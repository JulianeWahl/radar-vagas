import { describe, expect, it, vi } from 'vitest';
import type { CanalDiscord } from '../../gerado/prisma/client';
import { ErroFonte } from '../../infra/http';
import { idDoMomento, momentoDoId, type ClienteDiscord } from './cliente';
import { mensagemDeTexto, mensagemDoVaguinhas } from './exemplos';
import type { RepositorioDiscord } from './repositorio';
import { criarServicoDiscord, criarServicoDiscordDesligado } from './servico';

const AGORA = new Date('2026-12-23T12:00:00Z');
const DIA = 86_400_000;
const CANAL = '1200000000000000000';

function montar({ salvo = null, mensagens = [mensagemDoVaguinhas()], configurado = true }: { salvo?: Partial<CanalDiscord> | null; mensagens?: ReturnType<typeof mensagemDoVaguinhas>[]; configurado?: boolean } = {}) {
  const cliente = {
    canal: vi.fn(() => Promise.resolve({ id: CANAL, nome: 'vagas-junior', ultimaMensagemId: mensagens.at(-1)?.id ?? null })),
    mensagens: vi.fn(() => Promise.resolve(mensagens)),
  } satisfies ClienteDiscord;
  const linha = salvo && ({ id: CANAL, nome: null, ultimaMensagemId: null, lidoEm: null, mensagensLidas: 0, vagasEncontradas: 0, mensagens30Dias: null, ultimaMensagemEm: null, atualizadoEm: AGORA, ...salvo } satisfies CanalDiscord);
  const repositorio = {
    ler: vi.fn(() => Promise.resolve(linha)),
    gravarLeitura: vi.fn(() => Promise.resolve({ novas: 1, atualizadas: 0, semMudanca: 0 })),
  } satisfies RepositorioDiscord;
  const avaliar = vi.fn(() => Promise.resolve(1));
  const servico = criarServicoDiscord(configurado ? { canal: CANAL } : null, configurado ? cliente : null, repositorio, avaliar, () => AGORA);
  return { servico, cliente, repositorio, avaliar };
}

describe('servico do Discord', () => {
  it('na primeira leitura, volta 7 dias, grava as vagas com a fonte do canal e a atividade', async () => {
    const { servico, cliente, repositorio } = montar();
    const coleta = await servico.ler();
    expect(cliente.mensagens).toHaveBeenNthCalledWith(1, CANAL, idDoMomento(new Date(AGORA.getTime() - 7 * DIA)), 1500);
    expect(cliente.mensagens).toHaveBeenNthCalledWith(2, CANAL, idDoMomento(new Date(AGORA.getTime() - 30 * DIA)), 3000);
    expect(repositorio.gravarLeitura).toHaveBeenCalledWith(
      expect.objectContaining({
        canalId: CANAL,
        nome: 'vagas-junior',
        fonte: 'Discord · vagas-junior',
        ultimaMensagemId: '1330000000000000001',
        mensagens: 1,
        vagas: [expect.objectContaining({ idExterno: 'https://vagas.exemplo.test/jobs/42' })],
        atividade: { mensagens30Dias: 1, ultimaMensagemEm: momentoDoId('1330000000000000001') },
        releitura: false,
      }),
      AGORA,
    );
    expect(coleta).toMatchObject({ fonte: 'discord', resultado: 'sucesso', novas: 1, recebidas: 1, erro: null, aviso: null });
  });

  it('depois, lê desde a última mensagem lida', async () => {
    const { servico, cliente } = montar({ salvo: { ultimaMensagemId: '1320000000000000000' } });
    await servico.ler();
    expect(cliente.mensagens).toHaveBeenNthCalledWith(1, CANAL, '1320000000000000000', 1500);
  });

  it('sem configuração, não registra coleta, e o Reler explica o que falta', async () => {
    const { servico } = montar({ configurado: false });
    expect(await servico.ler()).toBeNull();
    await expect(servico.reler()).rejects.toMatchObject({ codigo: 'DISCORD_SEM_CONFIGURACAO' });
    expect(await servico.situacao()).toMatchObject({ estado: 'sem_configuracao', canalId: null });
  });

  it('reler volta 30 dias, avalia as vagas novas e devolve a situação', async () => {
    const { servico, cliente, repositorio, avaliar } = montar({ salvo: { ultimaMensagemId: '1320000000000000000', nome: 'vagas-junior' } });
    const releitura = await servico.reler();
    expect(cliente.mensagens).toHaveBeenCalledTimes(1);
    expect(cliente.mensagens).toHaveBeenCalledWith(CANAL, idDoMomento(new Date(AGORA.getTime() - 30 * DIA)), 1500);
    expect(repositorio.gravarLeitura).toHaveBeenCalledWith(expect.objectContaining({ releitura: true }), AGORA);
    expect(avaliar).toHaveBeenCalled();
    expect(releitura).toMatchObject({ mensagens: 1, vagas: 1, novas: 1, aviso: null, situacao: { estado: 'configurado', canal: 'vagas-junior' } });
  });

  it('mensagens vazias viram aviso do Message Content Intent', async () => {
    const { servico } = montar({ mensagens: [mensagemDeTexto('1330000000000000007', '')] });
    expect((await servico.ler())?.aviso).toMatch(/Message Content Intent/);
  });

  it('erro do Discord vira falha explicada na coleta e no Reler', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { servico, cliente } = montar();
    cliente.canal.mockRejectedValue(new ErroFonte('4xx', 'O Discord recusou o token do bot.'));
    expect(await servico.ler()).toMatchObject({ resultado: 'falha', erro: 'O Discord recusou o token do bot.' });
    await expect(servico.reler()).rejects.toMatchObject({ codigo: 'DISCORD_FALHOU', message: 'O Discord recusou o token do bot.' });
  });
});

describe('leitor do Discord desligado (o padrão)', () => {
  it('não lê nada, não aparece na coleta e recusa a releitura', async () => {
    const servico = criarServicoDiscordDesligado();
    expect(await servico.situacao()).toMatchObject({ estado: 'desligado', canalId: null, canal: null });
    expect(await servico.ler()).toBeNull();
    await expect(servico.reler()).rejects.toMatchObject({ status: 409, codigo: 'DISCORD_DESLIGADO' });
  });
});

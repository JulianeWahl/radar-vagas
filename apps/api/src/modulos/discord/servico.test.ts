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
  const servico = criarServicoDiscord(configurado ? { canais: [CANAL], ignorados: 0 } : null, configurado ? cliente : null, repositorio, avaliar, () => AGORA);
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
    expect(await servico.situacao()).toEqual({ estado: 'sem_configuracao', canais: [], canaisIgnorados: 0 });
  });

  it('reler volta 30 dias, avalia as vagas novas e devolve a situação', async () => {
    const { servico, cliente, repositorio, avaliar } = montar({ salvo: { ultimaMensagemId: '1320000000000000000', nome: 'vagas-junior' } });
    const releitura = await servico.reler();
    expect(cliente.mensagens).toHaveBeenCalledTimes(1);
    expect(cliente.mensagens).toHaveBeenCalledWith(CANAL, idDoMomento(new Date(AGORA.getTime() - 30 * DIA)), 1500);
    expect(repositorio.gravarLeitura).toHaveBeenCalledWith(expect.objectContaining({ releitura: true }), AGORA);
    expect(avaliar).toHaveBeenCalled();
    expect(releitura).toMatchObject({ mensagens: 1, vagas: 1, novas: 1, aviso: null, situacao: { estado: 'configurado', canais: [{ canalId: CANAL, canal: 'vagas-junior' }] } });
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

describe('vários canais', () => {
  const PLENO = '1400000000000000000';

  function montarVarios() {
    const nomes: Record<string, string> = { [CANAL]: 'junior', [PLENO]: 'pleno' };
    const cliente = {
      canal: vi.fn((id: string): ReturnType<ClienteDiscord['canal']> => Promise.resolve({ id, nome: nomes[id] ?? null, ultimaMensagemId: '1330000000000000001' })),
      mensagens: vi.fn(() => Promise.resolve([mensagemDoVaguinhas()])),
    } satisfies ClienteDiscord;
    const salvos: Record<string, Partial<CanalDiscord>> = { [CANAL]: { nome: 'junior', mensagens30Dias: 4 }, [PLENO]: { nome: 'pleno', mensagens30Dias: 9 } };
    const repositorio = {
      ler: vi.fn((id: string) =>
        Promise.resolve({ id, nome: null, ultimaMensagemId: null, lidoEm: null, mensagensLidas: 0, vagasEncontradas: 0, mensagens30Dias: null, ultimaMensagemEm: null, atualizadoEm: AGORA, ...salvos[id] } satisfies CanalDiscord),
      ),
      gravarLeitura: vi.fn(() => Promise.resolve({ novas: 1, atualizadas: 0, semMudanca: 0 })),
    } satisfies RepositorioDiscord;
    const servico = criarServicoDiscord({ canais: [CANAL, PLENO], ignorados: 1 }, cliente, repositorio, vi.fn(() => Promise.resolve(1)), () => AGORA);
    return { servico, cliente, repositorio };
  }

  it('a situação traz cada canal com a própria contagem e os itens ignorados do .env', async () => {
    const { servico } = montarVarios();
    expect(await servico.situacao()).toMatchObject({
      estado: 'configurado',
      canaisIgnorados: 1,
      canais: [
        { canalId: CANAL, canal: 'junior', mensagens30Dias: 4 },
        { canalId: PLENO, canal: 'pleno', mensagens30Dias: 9 },
      ],
    });
  });

  it('lê cada canal com a fonte "Discord · nome do canal" e soma numa coleta só', async () => {
    const { servico, repositorio } = montarVarios();
    const coleta = await servico.ler();
    const fontes = repositorio.gravarLeitura.mock.calls.map((chamada: unknown[]) => (chamada[0] as { fonte: string }).fonte);
    expect(fontes).toEqual(['Discord · junior', 'Discord · pleno']);
    expect(coleta).toMatchObject({ fonte: 'discord', resultado: 'sucesso', novas: 2, recebidas: 2, aviso: null });
  });

  it('um canal com erro não impede os outros e vira aviso', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { servico, cliente } = montarVarios();
    cliente.canal.mockImplementation((id: string) =>
      id === PLENO ? Promise.reject(new ErroFonte('4xx', 'O bot não tem acesso ao canal.')) : Promise.resolve({ id, nome: 'junior', ultimaMensagemId: null }),
    );
    const coleta = await servico.ler();
    expect(coleta).toMatchObject({ resultado: 'sucesso', novas: 1, aviso: `Canal ${PLENO}: O bot não tem acesso ao canal.` });
  });
});

describe('leitor do Discord desligado (o padrão)', () => {
  it('não lê nada, não aparece na coleta e recusa a releitura', async () => {
    const servico = criarServicoDiscordDesligado();
    expect(await servico.situacao()).toEqual({ estado: 'desligado', canais: [], canaisIgnorados: 0 });
    expect(await servico.ler()).toBeNull();
    await expect(servico.reler()).rejects.toMatchObject({ status: 409, codigo: 'DISCORD_DESLIGADO' });
  });
});

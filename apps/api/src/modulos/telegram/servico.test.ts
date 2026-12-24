import { describe, expect, it, vi } from 'vitest';
import type { GrupoTelegram } from '../../gerado/prisma/client';
import { ErroApi } from '../../infra/erros';
import type { ClienteTelegram, MensagemDoTelegram, SessaoTelegram } from './cliente';
import type { RepositorioTelegram } from './repositorio';
import { criarServicoTelegram, vagasDaMensagem } from './servico';

const AGORA = new Date('2026-12-22T12:00:00Z');

const mensagem = (id: number, texto: string, dados: Partial<MensagemDoTelegram> = {}): MensagemDoTelegram => ({
  id,
  data: AGORA,
  texto,
  link: `https://t.me/c/1000/${id}`,
  encaminhada: false,
  midia: null,
  ...dados,
});

const VAGA = 'Vaga: Desenvolvedora Front-end Júnior\nEmpresa: Loja Fictícia\nRemoto, CLT. Requisitos: React.\nhttps://vagas.exemplo.test/jobs/7';

const grupo = (dados: Partial<GrupoTelegram> = {}): GrupoTelegram => ({
  id: '-1001',
  nome: 'Vagas Fictícias',
  escolhido: true,
  ultimaMensagemId: 10,
  lidoEm: null,
  mensagensLidas: 0,
  vagasEncontradas: 0,
  mensagens30Dias: null,
  ultimaMensagemEm: null,
  atualizadoEm: AGORA,
  ...dados,
});

function montar({
  grupos = [grupo()],
  sessao = {},
  chaves = true,
  temSessao = true,
}: { grupos?: GrupoTelegram[]; sessao?: Partial<SessaoTelegram>; chaves?: boolean; temSessao?: boolean } = {}) {
  const completa: SessaoTelegram = {
    grupos: () => Promise.resolve([]),
    grupo: (alvo) => Promise.resolve({ id: alvo, nome: alvo }),
    mensagens: () => Promise.resolve([]),
    atividade: () => Promise.resolve({ mensagens: 4, ultimaEm: AGORA }),
    sair: () => Promise.resolve(),
    ...sessao,
  };
  const cliente: ClienteTelegram = { usar: (fazer) => fazer(completa) };
  const repositorio = {
    listar: vi.fn(() => Promise.resolve(grupos)),
    sincronizar: vi.fn(() => Promise.resolve()),
    escolher: vi.fn(() => Promise.resolve()),
    gravarLeitura: vi.fn(() => Promise.resolve({ novas: 1, atualizadas: 0, semMudanca: 0 })),
  } satisfies RepositorioTelegram;
  const arquivos = {
    lerChaves: () => Promise.resolve(chaves ? { apiId: 1, apiHash: 'a'.repeat(32) } : null),
    temSessao: () => temSessao,
    apagarSessao: vi.fn(() => Promise.resolve()),
  };
  const avaliar = vi.fn(() => Promise.resolve(1));
  const servico = criarServicoTelegram(arquivos, cliente, repositorio, ['Vagas Fictícias'], avaliar, () => AGORA);
  return { servico, repositorio, arquivos, avaliar };
}

describe('vagasDaMensagem', () => {
  it('vira vaga com nota parcial, link da mensagem e link de candidatura', () => {
    expect(vagasDaMensagem(mensagem(11, VAGA))).toEqual([
      expect.objectContaining({
        idExterno: '11',
        url: 'https://t.me/c/1000/11',
        urlCandidatura: 'https://vagas.exemplo.test/jobs/7',
        titulo: 'Desenvolvedora Front-end Júnior',
        empresa: 'Loja Fictícia',
        resumida: true,
        publicadaEm: AGORA,
      }),
    ]);
  });

  it('ignora imagem sem legenda', () => {
    expect(vagasDaMensagem(mensagem(14, '', { midia: 'photo' }))).toEqual([]);
  });

  it('lê mensagem encaminhada como qualquer outra', () => {
    expect(vagasDaMensagem(mensagem(15, VAGA, { encaminhada: true }))).toHaveLength(1);
  });

  it('ignora o que não é vaga', () => {
    expect(vagasDaMensagem(mensagem(12, 'Bom dia, pessoal! Alguém sabe de vaga de desenvolvedor?'))).toEqual([]);
  });

  it('dá um id para cada vaga de uma mensagem com várias', () => {
    const duas = `${VAGA}\n-----\nVaga: Analista de QA Pleno\nEmpresa: Exemplo Co\nHíbrido, PJ, requisitos: Cypress.`;
    expect(vagasDaMensagem(mensagem(13, duas)).map((v) => v.idExterno)).toEqual(['13#1', '13#2']);
  });
});

describe('ler', () => {
  it('lê só depois da última mensagem, grava com a fonte do grupo e a atividade de 30 dias', async () => {
    const mensagens = vi.fn(() => Promise.resolve([mensagem(11, VAGA), mensagem(12, 'Bom dia!')]));
    const atividade = vi.fn(() => Promise.resolve({ mensagens: 27, ultimaEm: AGORA }));
    const { servico, repositorio } = montar({ sessao: { mensagens, atividade } });
    const coleta = await servico.ler();
    const trintaDiasAtras = new Date('2026-11-22T12:00:00Z');
    expect(mensagens).toHaveBeenCalledWith('-1001', { depoisDe: 10, desde: trintaDiasAtras, limite: 1500 });
    expect(atividade).toHaveBeenCalledWith('-1001', trintaDiasAtras, 3000);
    expect(repositorio.gravarLeitura).toHaveBeenCalledWith(
      expect.objectContaining({
        grupoId: '-1001',
        fonte: 'Telegram · Vagas Fictícias',
        ultimaMensagemId: 12,
        mensagens: 2,
        vagas: [expect.objectContaining({ idExterno: '11' })],
        atividade: { mensagens30Dias: 27, ultimaMensagemEm: AGORA },
        releitura: false,
      }),
      AGORA,
    );
    expect(coleta).toMatchObject({ fonte: 'telegram', resultado: 'sucesso', novas: 1, recebidas: 1, erro: null, aviso: null });
  });

  it('não lê grupo que não foi escolhido', async () => {
    const mensagens = vi.fn(() => Promise.resolve([]));
    const { servico } = montar({ grupos: [grupo({ escolhido: false })], sessao: { mensagens } });
    expect(await servico.ler()).toBeNull();
    expect(mensagens).not.toHaveBeenCalled();
  });

  it('sem chaves ou sem sessão, não registra coleta', async () => {
    expect(await montar({ chaves: false }).servico.ler()).toBeNull();
    expect(await montar({ temSessao: false }).servico.ler()).toBeNull();
  });

  it('um grupo com problema não impede os outros e vira aviso', async () => {
    const mensagens = vi.fn((id: string) => (id === '-1001' ? Promise.reject(new Error('CHANNEL_PRIVATE')) : Promise.resolve([mensagem(5, VAGA)])));
    const { servico, repositorio } = montar({ grupos: [grupo(), grupo({ id: '-1002', nome: 'Outro Grupo' })], sessao: { mensagens } });
    const coleta = await servico.ler();
    expect(repositorio.gravarLeitura).toHaveBeenCalledTimes(1);
    expect(coleta).toMatchObject({ resultado: 'sucesso', aviso: 'Não consegui ler: Vagas Fictícias. Veja o terminal da API.' });
  });

  it('sessão encerrada vira falha com a explicação', async () => {
    const desconectado = new ErroApi(409, 'TELEGRAM_DESCONECTADO', 'O Telegram não está conectado.');
    const { servico } = montar({ sessao: { mensagens: () => Promise.reject(desconectado) } });
    expect(await servico.ler()).toMatchObject({ resultado: 'falha', erro: 'O Telegram não está conectado.' });
  });
});

describe('reler', () => {
  it('lê os últimos 30 dias do começo, sem a última mensagem, e avalia as vagas novas', async () => {
    const mensagens = vi.fn(() => Promise.resolve([mensagem(3, VAGA), mensagem(4, 'Bom dia!')]));
    const { servico, repositorio, avaliar } = montar({ sessao: { mensagens } });
    const releitura = await servico.reler('-1001');
    expect(mensagens).toHaveBeenCalledWith('-1001', { depoisDe: null, desde: new Date('2026-11-22T12:00:00Z'), limite: 1500 });
    expect(repositorio.gravarLeitura).toHaveBeenCalledWith(expect.objectContaining({ releitura: true, mensagens: 2 }), AGORA);
    expect(avaliar).toHaveBeenCalled();
    expect(releitura).toMatchObject({ mensagens: 2, vagas: 1, novas: 1, situacao: { estado: 'conectado' } });
  });

  it('sem vaga nova, não reavalia', async () => {
    const { servico, repositorio, avaliar } = montar();
    repositorio.gravarLeitura.mockResolvedValueOnce({ novas: 0, atualizadas: 0, semMudanca: 0 });
    expect(await servico.reler('-1001')).toMatchObject({ mensagens: 0, novas: 0 });
    expect(avaliar).not.toHaveBeenCalled();
  });

  it('recusa grupo não marcado e Telegram desconectado', async () => {
    await expect(montar({ grupos: [grupo({ escolhido: false })] }).servico.reler('-1001')).rejects.toMatchObject({ codigo: 'GRUPO_NAO_ESCOLHIDO' });
    await expect(montar().servico.reler('-999')).rejects.toMatchObject({ codigo: 'GRUPO_NAO_ESCOLHIDO' });
    await expect(montar({ temSessao: false }).servico.reler('-1001')).rejects.toMatchObject({ codigo: 'TELEGRAM_DESCONECTADO' });
  });

  it('falha do Telegram vira erro explicado, sem o objeto no log', async () => {
    const erro = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { servico } = montar({ sessao: { mensagens: () => Promise.reject(new Error('CHANNEL_PRIVATE')) } });
    await expect(servico.reler('-1001')).rejects.toMatchObject({ codigo: 'TELEGRAM_FALHOU' });
    erro.mockRestore();
  });
});

describe('grupos', () => {
  it('atualiza a lista com os grupos iniciais', async () => {
    const { servico, repositorio } = montar({ sessao: { grupos: () => Promise.resolve([{ id: '-1001', nome: 'Vagas Fictícias' }]) } });
    await servico.atualizarGrupos();
    expect(repositorio.sincronizar).toHaveBeenCalledWith([{ id: '-1001', nome: 'Vagas Fictícias' }], ['Vagas Fictícias']);
  });

  it('recusa escolher grupo fora da lista', async () => {
    await expect(montar().servico.escolher(['-999'])).rejects.toMatchObject({ codigo: 'GRUPO_DESCONHECIDO' });
  });

  it('mostra o estado sem conectar ao Telegram', async () => {
    expect((await montar({ chaves: false }).servico.situacao()).estado).toBe('sem_chaves');
    expect((await montar({ temSessao: false }).servico.situacao()).estado).toBe('desconectado');
    expect(await montar().servico.situacao()).toMatchObject({ estado: 'conectado', grupos: [{ id: '-1001', escolhido: true }], ultimaLeitura: null });
    const ativo = montar({ grupos: [grupo({ mensagens30Dias: 12, ultimaMensagemEm: AGORA })] });
    expect((await ativo.servico.situacao()).grupos[0]).toMatchObject({ mensagens30Dias: 12, ultimaMensagemEm: AGORA.toISOString() });
  });

  it('desconectar apaga a sessão mesmo se o Telegram não responder', async () => {
    const { servico, arquivos } = montar({ sessao: { sair: () => Promise.reject(new Error('sem rede')) } });
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const erro = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(await servico.desconectar()).toMatchObject({ encerradaNoTelegram: false });
    expect(arquivos.apagarSessao).toHaveBeenCalled();
    expect(erro.mock.calls.flat().every((parte) => typeof parte === 'string')).toBe(true);
  });

  it('desconectar encerra a sessão no Telegram antes de apagar o arquivo', async () => {
    const sair = vi.fn(() => Promise.resolve());
    const { servico, arquivos } = montar({ sessao: { sair } });
    expect(await servico.desconectar()).toMatchObject({ encerradaNoTelegram: true });
    expect(sair).toHaveBeenCalled();
    expect(arquivos.apagarSessao).toHaveBeenCalled();
  });
});

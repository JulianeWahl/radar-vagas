import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { VagaColetada } from '../../fontes/fonte';
import { criarPrisma } from '../../infra/prisma';
import { urlBancoDeTeste } from '../../testes/url-banco';
import { criarRepositorioTelegram } from './repositorio';

const prisma = criarPrisma(urlBancoDeTeste());
const repositorio = criarRepositorioTelegram(prisma);
const AGORA = new Date();
const ATIVIDADE = { mensagens30Dias: 9, ultimaMensagemEm: AGORA };

const vaga = (dados: Partial<VagaColetada> = {}): VagaColetada => ({
  idExterno: '11',
  url: 'https://t.me/c/1000/11',
  urlCandidatura: 'https://vagas.exemplo.test/jobs/7',
  titulo: 'Desenvolvedora Front-end Júnior',
  empresa: null,
  local: 'Remoto',
  modelo: 'remoto',
  niveis: ['junior'],
  tags: [],
  descricao: 'Vaga: Desenvolvedora Front-end Júnior. Remoto, CLT.',
  resumida: true,
  publicadaEm: AGORA,
  ...dados,
});

beforeEach(async () => {
  await prisma.grupoTelegram.deleteMany();
  await prisma.candidatura.deleteMany();
  await prisma.vaga.deleteMany();
});
afterAll(() => prisma.$disconnect());

describe('grupos', () => {
  it('na primeira vez, já escolhe os grupos iniciais pelo nome, sem ligar para acento e maiúscula', async () => {
    await repositorio.sincronizar(
      [
        { id: '-1001', nome: 'Vagas Fictícias Brasil' },
        { id: '-1002', nome: 'Grupo da Família Demo' },
      ],
      ['vagas ficticias brasil'],
    );
    expect((await repositorio.listar()).map((g) => [g.id, g.escolhido])).toEqual([
      ['-1001', true],
      ['-1002', false],
    ]);
  });

  it('depois, só atualiza nomes, mantém a escolha e tira grupo não escolhido que sumiu', async () => {
    await repositorio.sincronizar([{ id: '-1001', nome: 'A' }, { id: '-1002', nome: 'B' }, { id: '-1003', nome: 'C' }], []);
    await repositorio.escolher(['-1002']);
    await repositorio.sincronizar([{ id: '-1001', nome: 'A' }, { id: '-1003', nome: 'C novo' }], ['A']);
    expect((await repositorio.listar()).map((g) => [g.id, g.nome, g.escolhido])).toEqual([
      ['-1002', 'B', true],
      ['-1001', 'A', false],
      ['-1003', 'C novo', false],
    ]);
  });
});

describe('gravarLeitura', () => {
  it('grava as vagas e avança a última mensagem, sem repetir na leitura seguinte', async () => {
    await repositorio.sincronizar([{ id: '-1001', nome: 'Vagas Fictícias' }], ['Vagas Fictícias']);
    const leitura = { grupoId: '-1001', fonte: 'Telegram · Vagas Fictícias', vagas: [vaga()], ultimaMensagemId: 11, mensagens: 3, atividade: ATIVIDADE };
    expect(await repositorio.gravarLeitura(leitura, AGORA)).toEqual({ novas: 1, atualizadas: 0, semMudanca: 0 });
    expect(await repositorio.gravarLeitura({ ...leitura, ultimaMensagemId: null, mensagens: 0, vagas: [] }, AGORA)).toEqual({ novas: 0, atualizadas: 0, semMudanca: 0 });
    const [grupo] = await repositorio.listar();
    expect(grupo).toMatchObject({ ultimaMensagemId: 11, mensagensLidas: 3, vagasEncontradas: 1, lidoEm: AGORA, mensagens30Dias: 9, ultimaMensagemEm: AGORA });
    expect(await prisma.vaga.findFirst()).toMatchObject({ fonte: 'Telegram · Vagas Fictícias', idExterno: '11', resumida: true });
  });

  it('a releitura não soma de novo nos totais, não volta a última mensagem e atualiza a atividade', async () => {
    await repositorio.sincronizar([{ id: '-1001', nome: 'Vagas Fictícias' }], ['Vagas Fictícias']);
    const leitura = { grupoId: '-1001', fonte: 'Telegram · Vagas Fictícias', vagas: [vaga()], ultimaMensagemId: 11, mensagens: 3, atividade: ATIVIDADE };
    await repositorio.gravarLeitura(leitura, AGORA);
    const releitura = {
      ...leitura,
      vagas: [vaga(), vaga({ idExterno: '5', urlCandidatura: 'https://vagas.exemplo.test/jobs/5', titulo: 'Analista de QA Júnior' })],
      ultimaMensagemId: 8,
      mensagens: 20,
      atividade: { mensagens30Dias: 20, ultimaMensagemEm: null },
      releitura: true,
    };
    expect(await repositorio.gravarLeitura(releitura, AGORA)).toMatchObject({ novas: 1 });
    const [grupo] = await repositorio.listar();
    expect(grupo).toMatchObject({ ultimaMensagemId: 11, mensagensLidas: 3, vagasEncontradas: 2, mensagens30Dias: 20, ultimaMensagemEm: null });
  });

  it('vaga com o mesmo link de candidatura de outra fonte vira só mais uma origem', async () => {
    await repositorio.sincronizar([{ id: '-1001', nome: 'Vagas Fictícias' }], []);
    const existente = await prisma.vaga.create({
      data: { fonte: 'manual', idExterno: 'x', url: 'https://vagas.exemplo.test/jobs/7', titulo: 'Front-end Jr', descricao: 'Colada.' },
    });
    const resumo = await repositorio.gravarLeitura({ grupoId: '-1001', fonte: 'Telegram · Vagas Fictícias', vagas: [vaga()], ultimaMensagemId: 11, mensagens: 1, atividade: ATIVIDADE }, AGORA);
    expect(resumo).toEqual({ novas: 0, atualizadas: 0, semMudanca: 1 });
    expect(await prisma.origemVaga.findMany({ select: { vagaId: true, fonte: true, url: true } })).toEqual([
      { vagaId: existente.id, fonte: 'Telegram · Vagas Fictícias', url: 'https://t.me/c/1000/11' },
    ]);
  });
});

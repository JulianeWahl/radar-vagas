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

describe('vaga repetida entre grupos, sem empresa', () => {
  const DIA = 86_400_000;
  const TEXTO = [
    'Vaga: Desenvolvedora Front-end Júnior',
    'Remoto, CLT.',
    'Requisitos: React, TypeScript e testes.',
    'Benefícios: vale-refeição e plano de saúde.',
  ].join('\n');
  const POSTADA_EM = new Date(AGORA.getTime() - 2 * DIA);
  const doGrupoA = vaga({ idExterno: '11', url: 'https://t.me/c/1000/11', urlCandidatura: null, empresa: null, descricao: TEXTO, publicadaEm: POSTADA_EM });
  const doGrupoB = (dados: Partial<VagaColetada>) =>
    vaga({ url: `https://t.me/c/2000/${dados.idExterno}`, urlCandidatura: null, empresa: null, publicadaEm: AGORA, ...dados });

  const gravar = (grupoId: string, nome: string, vagas: VagaColetada[]) =>
    repositorio.gravarLeitura({ grupoId, fonte: `Telegram · ${nome}`, vagas, ultimaMensagemId: 1, mensagens: vagas.length, atividade: ATIVIDADE }, AGORA);

  beforeEach(async () => {
    await repositorio.sincronizar(
      [
        { id: '-1001', nome: 'Grupo A' },
        { id: '-1002', nome: 'Grupo B' },
      ],
      ['Grupo A', 'Grupo B'],
    );
  });

  it('a) o mesmo link de vaga, com outro rastreio, vira só mais uma origem', async () => {
    await gravar('-1001', 'Grupo A', [{ ...doGrupoA, descricao: 'Front Jr remoto', urlCandidatura: 'https://vagas.exemplo.test/jobs/7' }]);
    const resumo = await gravar('-1002', 'Grupo B', [
      doGrupoB({
        idExterno: '55',
        titulo: 'Dev React Jr',
        descricao: 'Outro texto',
        urlCandidatura: 'https://vagas.exemplo.test/jobs/7/?utm_source=grupob&utm_medium=telegram',
      }),
    ]);
    expect(resumo).toEqual({ novas: 0, atualizadas: 0, semMudanca: 1 });
    expect(await prisma.vaga.count()).toBe(1);
    expect(await prisma.origemVaga.findMany({ select: { fonte: true, url: true } })).toEqual([
      { fonte: 'Telegram · Grupo B', url: 'https://t.me/c/2000/55' },
    ]);
  });

  it('b) mesmo título e texto mais de 90% parecido, em até 7 dias, vira só mais uma origem', async () => {
    await gravar('-1001', 'Grupo A', [doGrupoA]);
    const copia = doGrupoB({ idExterno: '56', titulo: 'DESENVOLVEDORA FRONT END JÚNIOR', descricao: `📢 ${TEXTO}` });
    expect(await gravar('-1002', 'Grupo B', [copia])).toEqual({ novas: 0, atualizadas: 0, semMudanca: 1 });
    expect(await prisma.vaga.count()).toBe(1);
    expect(await prisma.origemVaga.count({ where: { fonte: 'Telegram · Grupo B' } })).toBe(1);
  });

  it('b) com texto diferente, ou postada mais de 7 dias depois, é outra vaga', async () => {
    await gravar('-1001', 'Grupo A', [doGrupoA]);
    const outroTexto = doGrupoB({ idExterno: '57', descricao: 'Vaga: Desenvolvedora Front-end Júnior\nPresencial em Recife, PJ. Requisitos: Vue e Figma.' });
    const muitoDepois = doGrupoB({ idExterno: '58', descricao: TEXTO, publicadaEm: new Date(POSTADA_EM.getTime() + 8 * DIA) });
    expect(await gravar('-1002', 'Grupo B', [outroTexto, muitoDepois])).toMatchObject({ novas: 2 });
    expect(await prisma.origemVaga.count()).toBe(0);
  });

  it('duas vagas da mesma mensagem não viram uma só por terem o mesmo link da mensagem', async () => {
    const resumo = await gravar('-1001', 'Grupo A', [
      vaga({ idExterno: '20#1', url: 'https://t.me/c/1000/20', urlCandidatura: null, empresa: null, titulo: 'Dev Front Jr', descricao: 'Front com React' }),
      vaga({ idExterno: '20#2', url: 'https://t.me/c/1000/20', urlCandidatura: null, empresa: null, titulo: 'Analista de QA Jr', descricao: 'Testes com Cypress' }),
    ]);
    expect(resumo).toMatchObject({ novas: 2 });
  });
});

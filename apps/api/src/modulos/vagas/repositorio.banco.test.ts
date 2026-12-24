import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { VagaColetada } from '../../fontes/fonte';
import { criarPrisma } from '../../infra/prisma';
import { urlBancoDeTeste } from '../../testes/url-banco';
import { criarRepositorioVagas } from './repositorio';

const prisma = criarPrisma(urlBancoDeTeste());
const repositorio = criarRepositorioVagas(prisma);

const vaga: VagaColetada = {
  idExterno: '1',
  url: 'https://exemplo.com/1',
  urlCandidatura: null,
  titulo: 'Dev Júnior',
  empresa: 'Exemplo',
  local: null,
  modelo: 'remoto',
  niveis: ['junior'],
  tags: ['React'],
  descricao: 'Texto original',
  resumida: false,
  publicadaEm: new Date('2026-12-01T00:00:00Z'),
};

const busca = (vagas: VagaColetada[], completa = true) => ({ vagas, completa });
const diasAtras = (dias: number) => new Date(Date.now() - dias * 86_400_000);

beforeEach(async () => {
  await prisma.candidatura.deleteMany();
  await prisma.vaga.deleteMany();
});
afterAll(() => prisma.$disconnect());

describe('gravarColetadas', () => {
  it('não duplica quando a coleta roda duas vezes', async () => {
    expect(await repositorio.gravarColetadas('a', busca([vaga]))).toEqual({ novas: 1, atualizadas: 0, semMudanca: 0 });
    expect(await repositorio.gravarColetadas('a', busca([vaga]))).toEqual({ novas: 0, atualizadas: 0, semMudanca: 1 });
    expect(await prisma.vaga.count()).toBe(1);
  });

  it('atualiza o anúncio sem desfazer uma vaga pulada', async () => {
    await repositorio.gravarColetadas('a', busca([vaga]));
    await prisma.vaga.updateMany({ data: { situacao: 'pulada' } });

    const resumo = await repositorio.gravarColetadas('a', busca([{ ...vaga, descricao: 'Texto corrigido' }]));

    expect(resumo.atualizadas).toBe(1);
    expect(await prisma.vaga.findMany()).toMatchObject([{ descricao: 'Texto corrigido', situacao: 'pulada' }]);
  });

  it('não duplica com coletas ao mesmo tempo', async () => {
    await Promise.all(Array.from({ length: 5 }, () => repositorio.gravarColetadas('a', busca([vaga]))));
    expect(await prisma.vaga.count()).toBe(1);
  });

  it('aceita o mesmo id em fontes diferentes', async () => {
    await repositorio.gravarColetadas('a', busca([vaga]));
    await repositorio.gravarColetadas('b', busca([vaga]));
    expect(await prisma.vaga.count()).toBe(2);
  });

  it('não grava vaga nova com mais de 90 dias, mas continua atualizando a que já existe', async () => {
    const velha = { ...vaga, idExterno: 'velha', publicadaEm: diasAtras(100) };
    const resumo = await repositorio.gravarColetadas('a', busca([vaga, velha, { ...velha, idExterno: 'sem-data', publicadaEm: null }]));
    expect(resumo.novas).toBe(2);
    expect((await prisma.vaga.findMany({ orderBy: { id: 'asc' } })).map((v) => v.idExterno)).toEqual(['1', 'sem-data']);
    await prisma.vaga.updateMany({ data: { publicadaEm: diasAtras(100) } });
    const antiga = { ...vaga, publicadaEm: diasAtras(100), descricao: 'Texto novo' };
    expect(await repositorio.gravarColetadas('a', busca([antiga]))).toMatchObject({ atualizadas: 1 });
  });

  it('marca como encerrada só a que sumiu daquela fonte, e desmarca se voltar', async () => {
    const encerradas = async () =>
      (await prisma.vaga.findMany({ where: { encerradaEm: { not: null } } })).map((v) => v.fonte + v.idExterno);
    const outra = { ...vaga, idExterno: '2' };
    await repositorio.gravarColetadas('a', busca([vaga, outra]));
    await repositorio.gravarColetadas('b', busca([vaga]));
    await prisma.vaga.create({ data: { ...vaga, fonte: 'manual' } });

    await repositorio.gravarColetadas('a', busca([vaga], false));
    expect(await encerradas()).toEqual([]);
    // Resposta vazia parece falha da fonte, não o fim de todas as vagas.
    await repositorio.gravarColetadas('a', busca([]));
    expect(await encerradas()).toEqual([]);
    // Coleta suspeita: o serviço pede para não encerrar.
    await repositorio.gravarColetadas('a', busca([vaga]), false);
    expect(await encerradas()).toEqual([]);
    await repositorio.gravarColetadas('a', busca([vaga]));
    expect(await encerradas()).toEqual(['a2']);
    await repositorio.gravarColetadas('a', busca([vaga, outra]));
    expect(await encerradas()).toEqual([]);
  });
});

it('criar devolve null quando a restrição única recusa a vaga', async () => {
  expect(await repositorio.criar('manual', vaga)).toMatchObject({ situacao: 'nova' });
  expect(await repositorio.criar('manual', vaga)).toBeNull();
});

describe('listar', () => {
  const filtro = { lista: 'fila', dias: null, pagina: 1 } as const;
  const ids = async (extra: object = {}) =>
    (await repositorio.listar({ ...filtro, ...extra })).itens.map((v) => v.idExterno);

  beforeEach(async () => {
    await prisma.vaga.createMany({
      data: [
        { ...vaga, fonte: 'a', idExterno: 'baixa', grupo: '1', nota: 20, pais: 'Brasil', plenoPossivel: true },
        { ...vaga, fonte: 'b', idExterno: 'alta', grupo: '2', nota: 90, pais: null, modelo: 'hibrido', niveis: ['junior', 'pleno'] },
        { ...vaga, fonte: 'a', idExterno: 'sem-nota', grupo: '3' },
        { ...vaga, fonte: 'a', idExterno: 'pulada', nota: 99, situacao: 'pulada' },
        { ...vaga, fonte: 'a', idExterno: 'descartada', descarte: 'Título de cargo alto' },
      ],
    });
  });

  it('ordena por nota, com as sem nota no fim', async () => {
    expect(await ids()).toEqual(['alta', 'baixa', 'sem-nota']);
  });

  it.each([
    [{ notaMin: 50 }, ['alta']],
    [{ modelo: 'hibrido' }, ['alta']],
    [{ fonte: 'b' }, ['alta']],
    [{ pais: 'Brasil' }, ['baixa']],
    [{ plenoPossivel: 'sim' }, ['baixa']],
    [{ nivel: 'pleno' }, ['alta']],
    [{ pais: 'nao_informado' }, ['alta', 'sem-nota']],
    [{ lista: 'puladas' }, ['pulada']],
    [{ lista: 'descartadas' }, ['descartada']],
  ])('filtra por %o', async (extra, esperado) => {
    expect(await ids(extra)).toEqual(esperado);
  });

  it('conta cada lista sem os filtros e divide em páginas', async () => {
    await prisma.vaga.createMany({
      data: Array.from({ length: 20 }, (_, i) => ({ ...vaga, fonte: 'c', idExterno: String(i), nota: 50, grupo: `c${i}` })),
    });
    const pagina = await repositorio.listar({ ...filtro, pagina: 2 });
    expect(pagina).toMatchObject({ total: 23, paginas: 2, totais: { fila: 23, puladas: 1, descartadas: 1 } });
    expect(pagina.itens).toHaveLength(3);
    expect(pagina.opcoes.fontes).toEqual(['a', 'b', 'c']);
  });
});

describe('listar com grupos e datas', () => {
  const criar = (idExterno: string, dados: object) =>
    prisma.vaga.create({ data: { ...vaga, fonte: 'a', idExterno, grupo: idExterno, ...dados } });
  const listar = async (extra: object = {}) =>
    (await repositorio.listar({ lista: 'fila', dias: null, pagina: 1, ...extra })).itens.map((v) => [v.idExterno, v.maisNoGrupo]);

  it('mostra a maior nota de cada empresa e abre o grupo inteiro', async () => {
    await criar('x-50', { grupo: 'x', nota: 50 });
    await criar('x-90', { grupo: 'x', nota: 90 });
    await criar('x-70', { grupo: 'x', nota: 70 });
    await criar('y-80', { grupo: 'y', nota: 80 });
    expect(await listar()).toEqual([['x-90', 2], ['y-80', 0]]);
    expect(await listar({ notaMin: 60 })).toEqual([['x-90', 1], ['y-80', 0]]);
    expect(await listar({ grupo: 'x' })).toEqual([['x-90', 0], ['x-70', 0], ['x-50', 0]]);
  });

  it('divide em páginas por empresa, não por vaga', async () => {
    for (let i = 0; i < 21; i++) await criar(`g${i}`, { nota: 50 });
    for (let i = 0; i < 21; i++) await criar(`x${i}`, { grupo: 'x', nota: 90 });
    const pagina = await repositorio.listar({ lista: 'fila', dias: null, pagina: 2 });
    expect(pagina).toMatchObject({ total: 42, paginas: 2 });
    expect(pagina.itens).toHaveLength(2);
  });

  it('em nota igual, a mais recente vem primeiro, e as encerradas ficam no fim', async () => {
    await criar('antiga', { nota: 80, data: diasAtras(20) });
    await criar('recente', { nota: 80, data: diasAtras(2) });
    await criar('encerrada', { nota: 99, data: diasAtras(1), encerradaEm: new Date() });
    await criar('meio', { nota: 70, data: diasAtras(10) });
    const ids = async (extra?: object) => (await listar(extra)).map(([id]) => id);
    expect(await ids()).toEqual(['recente', 'antiga', 'meio', 'encerrada']);
    expect(await ids({ dias: 7 })).toEqual(['recente', 'encerrada']);
    expect(await ids({ dias: 15 })).toEqual(['recente', 'meio', 'encerrada']);
  });

  it('esconde as mais antigas que o filtro, menos as coladas, e conta quantas ficaram de fora', async () => {
    await criar('nova', { nota: 50, data: diasAtras(10) });
    await criar('velha', { nota: 90, data: diasAtras(95) });
    await prisma.vaga.create({ data: { ...vaga, fonte: 'manual', idExterno: 'colada', grupo: 'c', data: diasAtras(200) } });
    const pagina = await repositorio.listar({ lista: 'fila', dias: 90, pagina: 1 });
    expect(pagina.itens.map((v) => v.idExterno)).toEqual(['nova', 'colada']);
    expect(pagina).toMatchObject({ total: 2, antigas: 1, totais: { fila: 2 } });
    expect(await listar()).toHaveLength(3);
  });
});

it('só uma de duas decisões ao mesmo tempo é aceita', async () => {
  const criada = await repositorio.criar('manual', vaga);
  const pular = () => repositorio.mudarSituacao(criada?.id ?? 0, 'nova', 'pulada', 'x');
  const resultados = await Promise.all([pular(), pular()]);
  expect(resultados.filter(Boolean)).toHaveLength(1);
});

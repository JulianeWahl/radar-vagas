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
  titulo: 'Dev Júnior',
  empresa: 'Exemplo',
  local: null,
  modelo: 'remoto',
  niveis: ['junior'],
  tags: ['React'],
  descricao: 'Texto original',
  publicadaEm: new Date('2026-12-01T00:00:00Z'),
};

beforeEach(async () => {
  await prisma.vaga.deleteMany();
});
afterAll(() => prisma.$disconnect());

describe('gravarColetadas', () => {
  it('não duplica quando a coleta roda duas vezes', async () => {
    expect(await repositorio.gravarColetadas('a', [vaga])).toEqual({ novas: 1, atualizadas: 0, semMudanca: 0 });
    expect(await repositorio.gravarColetadas('a', [vaga])).toEqual({ novas: 0, atualizadas: 0, semMudanca: 1 });
    expect(await prisma.vaga.count()).toBe(1);
  });

  it('atualiza o anúncio sem desfazer uma vaga pulada', async () => {
    await repositorio.gravarColetadas('a', [vaga]);
    await prisma.vaga.updateMany({ data: { situacao: 'pulada' } });

    const resumo = await repositorio.gravarColetadas('a', [{ ...vaga, descricao: 'Texto corrigido' }]);

    expect(resumo.atualizadas).toBe(1);
    expect(await prisma.vaga.findMany()).toMatchObject([{ descricao: 'Texto corrigido', situacao: 'pulada' }]);
  });

  it('não duplica com coletas ao mesmo tempo', async () => {
    await Promise.all(Array.from({ length: 5 }, () => repositorio.gravarColetadas('a', [vaga])));
    expect(await prisma.vaga.count()).toBe(1);
  });

  it('aceita o mesmo id em fontes diferentes', async () => {
    await repositorio.gravarColetadas('a', [vaga]);
    await repositorio.gravarColetadas('b', [vaga]);
    expect(await prisma.vaga.count()).toBe(2);
  });
});

it('criar devolve null quando a restrição única recusa a vaga', async () => {
  expect(await repositorio.criar('manual', vaga)).toMatchObject({ situacao: 'nova' });
  expect(await repositorio.criar('manual', vaga)).toBeNull();
});

describe('listar', () => {
  const filtro = { lista: 'fila', pagina: 1 } as const;
  const ids = async (extra: object = {}) =>
    (await repositorio.listar({ ...filtro, ...extra })).itens.map((v) => v.idExterno);

  beforeEach(async () => {
    await prisma.vaga.createMany({
      data: [
        { ...vaga, fonte: 'a', idExterno: 'baixa', nota: 20, pais: 'Brasil' },
        { ...vaga, fonte: 'b', idExterno: 'alta', nota: 90, pais: null, modelo: 'hibrido' },
        { ...vaga, fonte: 'a', idExterno: 'sem-nota' },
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
    [{ pais: 'nao_informado' }, ['alta', 'sem-nota']],
    [{ lista: 'puladas' }, ['pulada']],
    [{ lista: 'descartadas' }, ['descartada']],
  ])('filtra por %o', async (extra, esperado) => {
    expect(await ids(extra)).toEqual(esperado);
  });

  it('conta cada lista sem os filtros e divide em páginas', async () => {
    await prisma.vaga.createMany({
      data: Array.from({ length: 20 }, (_, i) => ({ ...vaga, fonte: 'c', idExterno: String(i), nota: 50 })),
    });
    const pagina = await repositorio.listar({ ...filtro, pagina: 2 });
    expect(pagina).toMatchObject({ total: 23, paginas: 2, totais: { fila: 23, puladas: 1, descartadas: 1 } });
    expect(pagina.itens).toHaveLength(3);
    expect(pagina.opcoes.fontes).toEqual(['a', 'b', 'c']);
  });
});

it('só uma de duas decisões ao mesmo tempo é aceita', async () => {
  const criada = await repositorio.criar('manual', vaga);
  const pular = () => repositorio.mudarSituacao(criada?.id ?? 0, 'nova', 'pulada', 'x');
  const resultados = await Promise.all([pular(), pular()]);
  expect(resultados.filter(Boolean)).toHaveLength(1);
});

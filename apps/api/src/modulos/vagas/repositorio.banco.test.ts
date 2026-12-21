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

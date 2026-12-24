import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { criarPrisma } from '../../infra/prisma';
import { urlBancoDeTeste } from '../../testes/url-banco';
import { criarVagasDasEmpresas } from './vagas';

const prisma = criarPrisma(urlBancoDeTeste());
const vagas = criarVagasDasEmpresas(prisma);

const nova = (idExterno: string, dados: Record<string, unknown> = {}) =>
  prisma.vaga.create({
    data: { fonte: 'teste', idExterno, titulo: `Vaga ${idExterno}`, empresa: 'Papelaria Fictícia', descricao: 'Texto fictício.', ...dados },
  });

beforeEach(async () => {
  await prisma.candidatura.deleteMany();
  await prisma.vaga.deleteMany();
});
afterAll(() => prisma.$disconnect());

describe('vagas abertas das empresas', () => {
  it('só as abertas com empresa, sem repetidas, da mais nova para a mais antiga', async () => {
    const antiga = await nova('antiga', { criadaEm: new Date('2026-12-01T10:00:00Z') });
    await nova('recente', { criadaEm: new Date('2026-12-20T10:00:00Z') });
    await nova('sem-empresa', { empresa: null });
    await nova('sumiu', { encerradaEm: new Date() });
    await nova('encerrada', { situacao: 'encerrada' });
    await nova('repetida', { repetidaDeId: antiga.id });
    const abertas = await vagas.abertas();
    expect(abertas.map((v) => v.titulo)).toEqual(['Vaga recente', 'Vaga antiga']);
    expect(abertas[0]).toMatchObject({ empresa: 'Papelaria Fictícia', descricao: 'Texto fictício.', criadaEm: '2026-12-20T10:00:00.000Z' });
  });
});

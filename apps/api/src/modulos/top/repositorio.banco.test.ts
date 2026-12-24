import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { criarPrisma } from '../../infra/prisma';
import { urlBancoDeTeste } from '../../testes/url-banco';
import { criarRepositorioTop } from './repositorio';

const prisma = criarPrisma(urlBancoDeTeste());
const repositorio = criarRepositorioTop(prisma);
const AGORA = new Date();
const HOJE = '2026-12-21';
let contador = 0;

async function vaga(dados: { nota: number; grupo?: string; fonte?: string; situacao?: 'nova' | 'pulada' | 'autorizada'; descarte?: string; encerrada?: boolean; repetidaDeId?: number; afirmativa?: boolean; pais?: string; data?: Date }) {
  contador++;
  return prisma.vaga.create({
    data: {
      fonte: dados.fonte ?? `fonte-${contador}`,
      idExterno: String(contador),
      url: `https://exemplo.test/${contador}`,
      titulo: `Vaga ${contador}`,
      descricao: 'Texto.',
      nota: dados.nota,
      grupo: dados.grupo ?? `empresa ${contador}`,
      situacao: dados.situacao ?? 'nova',
      descarte: dados.descarte ?? null,
      encerradaEm: dados.encerrada ? AGORA : null,
      repetidaDeId: dados.repetidaDeId ?? null,
      afirmativaParaVoce: dados.afirmativa ? 'Vaga afirmativa para mulheres, você se encaixa' : null,
      pais: dados.pais ?? null,
      data: dados.data ?? AGORA,
    },
  });
}
const ids = (lista: { id: number }[]) => lista.map((v) => v.id);

beforeEach(async () => {
  await prisma.topDoDia.deleteMany();
  await prisma.candidatura.deleteMany();
  await prisma.vaga.deleteMany();
});
afterAll(() => prisma.$disconnect());

describe('Priorizar vagas no Brasil', () => {
  const ONTEM = new Date(AGORA.getTime() - 86_400_000);

  it('ligada, desempata a mesma nota pela vaga no Brasil, mesmo mais antiga, sem passar na frente de nota maior', async () => {
    const maior = await vaga({ nota: 90, pais: 'Portugal' });
    const fora = await vaga({ nota: 80, pais: 'Portugal', data: AGORA });
    const brasil = await vaga({ nota: 80, pais: 'Brasil', data: ONTEM });
    expect(ids(await repositorio.doDia(HOJE, AGORA, { priorizarBrasil: true }))).toEqual([maior.id, brasil.id, fora.id]);
  });

  it('desligada, a mesma nota segue pela mais nova', async () => {
    const fora = await vaga({ nota: 80, pais: 'Portugal', data: AGORA });
    const brasil = await vaga({ nota: 80, pais: 'Brasil', data: ONTEM });
    expect(ids(await repositorio.doDia(HOJE, AGORA, { priorizarBrasil: false }))).toEqual([fora.id, brasil.id]);
  });
});

describe('Top do dia', () => {
  it('escolhe pela nota, com nota mínima de 60, uma por empresa e no máximo 4 por fonte', async () => {
    const a = await vaga({ nota: 95, grupo: 'x', fonte: 'github' });
    await vaga({ nota: 94, grupo: 'x', fonte: 'indeed' });
    const outras = [];
    for (const nota of [90, 89, 88, 87]) outras.push(await vaga({ nota, fonte: 'github' }));
    const indeed = await vaga({ nota: 70, fonte: 'indeed' });
    await vaga({ nota: 59, fonte: 'indeed' });
    expect(ids(await repositorio.doDia(HOJE, AGORA))).toEqual([a.id, outras[0]?.id, outras[1]?.id, outras[2]?.id, indeed.id]);
  });

  it('deixa de fora vaga pulada, autorizada, descartada, encerrada e repetida', async () => {
    const boa = await vaga({ nota: 80 });
    await vaga({ nota: 99, situacao: 'pulada' });
    await vaga({ nota: 99, situacao: 'autorizada' });
    await vaga({ nota: 99, descarte: 'Sênior' });
    await vaga({ nota: 99, encerrada: true });
    await vaga({ nota: 99, repetidaDeId: boa.id });
    expect(ids(await repositorio.doDia(HOJE, AGORA))).toEqual([boa.id]);
  });

  it('fica igual no mesmo dia, mesmo com vaga nova melhor', async () => {
    const primeira = await vaga({ nota: 70 });
    expect(ids(await repositorio.doDia(HOJE, AGORA))).toEqual([primeira.id]);
    await vaga({ nota: 99 });
    expect(ids(await repositorio.doDia(HOJE, AGORA))).toEqual([primeira.id]);
  });

  it.each(['pulada', 'encerrada'] as const)('quando uma sai (%s), entra a próxima no fim, e a que saiu não volta como reposição', async (saida) => {
    const vagas = [];
    for (let i = 0; i < 12; i++) vagas.push(await vaga({ nota: 99 - i }));
    const terceira = vagas[2]?.id ?? 0;
    const antes = ids(await repositorio.doDia(HOJE, AGORA));
    expect(antes).toEqual(ids(vagas.slice(0, 10)));
    await prisma.vaga.update({ where: { id: terceira }, data: { situacao: saida } });
    const depois = ids(await repositorio.doDia(HOJE, AGORA));
    expect(depois).toEqual([...ids(vagas.slice(0, 2)), ...ids(vagas.slice(3, 10)), vagas[10]?.id]);

    // Desfeita a saída, a vaga volta ao lugar dela, e a lista continua com 10.
    await prisma.vaga.update({ where: { id: terceira }, data: { situacao: 'nova' } });
    expect(ids(await repositorio.doDia(HOJE, AGORA))).toEqual(antes);
  });

  it('com menos de 10 boas, mostra menos e não completa com vaga ruim', async () => {
    await vaga({ nota: 40 });
    const boa = await vaga({ nota: 61 });
    expect(ids(await repositorio.doDia(HOJE, AGORA))).toEqual([boa.id]);
  });

  it('outro dia, outra escolha', async () => {
    const primeira = await vaga({ nota: 70 });
    await repositorio.doDia(HOJE, AGORA);
    const melhor = await vaga({ nota: 99 });
    expect(ids(await repositorio.doDia('2026-12-22', AGORA))).toEqual([melhor.id, primeira.id]);
  });

  it('afirmativa em que você se encaixa vem antes, com nota mínima e limites mantidos', async () => {
    const alta = await vaga({ nota: 95 });
    const afirmativa = await vaga({ nota: 61, afirmativa: true });
    await vaga({ nota: 59, afirmativa: true });
    // Na mesma empresa, a afirmativa entra no lugar da de nota maior: só uma por empresa.
    await vaga({ nota: 90, grupo: 'x' });
    const daEmpresa = await vaga({ nota: 70, grupo: 'x', afirmativa: true });
    expect(ids(await repositorio.doDia(HOJE, AGORA))).toEqual([daEmpresa.id, afirmativa.id, alta.id]);
  });

  it('duas aberturas ao mesmo tempo dão a mesma lista', async () => {
    for (let i = 0; i < 5; i++) await vaga({ nota: 90 - i });
    const [um, dois] = await Promise.all([repositorio.doDia(HOJE, AGORA), repositorio.doDia(HOJE, AGORA)]);
    expect(ids(um)).toEqual(ids(dois));
    expect(await prisma.itemDoTop.count()).toBe(5);
  });
});

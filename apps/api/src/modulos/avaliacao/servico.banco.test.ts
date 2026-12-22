import { esquemaPerfil } from '@radar/contratos';
import { afterAll, beforeEach, expect, it } from 'vitest';
import { criarPrisma } from '../../infra/prisma';
import { urlBancoDeTeste } from '../../testes/url-banco';
import { criarRepositorioPerfil } from '../perfil/repositorio';
import { criarAvaliarVagas } from './servico';

const prisma = criarPrisma(urlBancoDeTeste());
const perfis = criarRepositorioPerfil(prisma);
const avaliar = criarAvaliarVagas(prisma, perfis);

const perfil = esquemaPerfil.parse({
  nome: 'Juliane Demo',
  anosExperiencia: null,
  cursoConcluido: false,
  cidadesProximas: [],
  habilidades: [{ nome: 'React', sinonimos: [], grupo: 'principal', foco: false }],
  idiomas: [{ nome: 'Inglês', nivel: 'basico' }],
});

beforeEach(async () => {
  await prisma.candidatura.deleteMany();
  await prisma.vaga.deleteMany();
  await prisma.perfil.deleteMany();
  const comum = { descricao: 'Vaga para trabalhar com React.' };
  await prisma.vaga.createMany({
    data: [
      { ...comum, fonte: 'a', idExterno: '1', url: 'https://exemplo.com/1', titulo: 'Dev Júnior', niveis: ['junior'], situacao: 'pulada' },
      { ...comum, fonte: 'a', idExterno: '2', url: 'https://exemplo.com/2', titulo: 'Dev Sênior', niveis: ['senior'] },
      { ...comum, fonte: 'manual', idExterno: '3', url: 'https://exemplo.com/3', titulo: 'Dev Sênior', niveis: ['senior'] },
    ],
  });
});
afterAll(() => prisma.$disconnect());

it('marca repetidas mesmo sem perfil', async () => {
  await prisma.vaga.updateMany({ where: { idExterno: '3' }, data: { urlCandidatura: 'https://exemplo.com/1' } });
  await avaliar();
  const [primeira, , terceira] = await prisma.vaga.findMany({ orderBy: { id: 'asc' } });
  expect(terceira).toMatchObject({ repetidaDeId: primeira?.id, grupo: primeira?.grupo });
});

it('não dá nota enquanto não há perfil', async () => {
  expect(await avaliar()).toBeNull();
  expect(await prisma.vaga.count({ where: { nota: { not: null } } })).toBe(0);
});

it('grava nota, motivos e descarte sem mexer na situação', async () => {
  await perfis.salvar(perfil);
  expect(await avaliar()).toBe(3);
  expect(await prisma.vaga.findMany({ orderBy: { id: 'asc' } })).toMatchObject([
    { nota: 64, situacao: 'pulada', descarte: null }, // 59 + 5 de vaga publicada hoje
    { nota: null, motivos: [], descarte: 'Título de cargo alto: "Sênior"' },
    { nota: 3, descarte: null },
  ]);
});

it('só regrava o que mudou, inclusive depois de trocar o perfil', async () => {
  await perfis.salvar(perfil);
  await avaliar();
  expect(await avaliar()).toBe(0);
  await perfis.salvar({ ...perfil, habilidades: [] });
  expect(await perfis.ler()).toEqual({ ...perfil, habilidades: [] });
  expect(await avaliar()).toBe(2);
});

import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { criarPrisma } from '../../infra/prisma';
import { urlBancoDeTeste } from '../../testes/url-banco';
import { criarRepositorioAnalise, type VagaParaGuardar } from './repositorio';

const prisma = criarPrisma(urlBancoDeTeste());
const repositorio = criarRepositorioAnalise(prisma);

const vaga = (dados: Partial<VagaParaGuardar> = {}): VagaParaGuardar => ({
  idExterno: 'https://vagas.exemplo.test/jobs/7',
  url: 'https://vagas.exemplo.test/jobs/7',
  urlCandidatura: null,
  titulo: 'Desenvolvedora Front-end Júnior',
  empresa: 'Loja Fictícia',
  local: 'Remoto',
  modelo: 'remoto',
  niveis: ['junior'],
  tags: [],
  descricao: 'Vaga fictícia.',
  resumida: true,
  publicadaEm: null,
  ...dados,
});

beforeEach(async () => {
  await prisma.candidatura.deleteMany();
  await prisma.vaga.deleteMany();
});
afterAll(() => prisma.$disconnect());

describe('salvar vaga analisada', () => {
  it('cria com a fonte "analisada" e, de novo, só devolve a mesma', async () => {
    const primeira = await repositorio.salvar(vaga());
    expect(primeira.jaExistia).toBe(false);
    expect(await prisma.vaga.findUnique({ where: { id: primeira.vagaId } })).toMatchObject({ fonte: 'analisada', situacao: 'nova' });
    expect(await repositorio.salvar(vaga())).toEqual({ vagaId: primeira.vagaId, jaExistia: true });
    expect(await prisma.vaga.count()).toBe(1);
    expect(await prisma.origemVaga.count()).toBe(0);
  });

  it('a mesma vaga de outra fonte, pela empresa e título, ganha a origem "analisada"', async () => {
    const existente = await prisma.vaga.create({
      data: { fonte: 'frontendbr', idExterno: '1', url: 'https://exemplo.test/issue/1', titulo: 'Desenvolvedora front end júnior', empresa: 'Loja Fictícia Ltda.', descricao: 'x' },
    });
    expect(await repositorio.buscarMesma(null, 'Loja Fictícia', 'Desenvolvedora Front-end Júnior')).toMatchObject({ id: existente.id });
    expect(await repositorio.salvar(vaga())).toEqual({ vagaId: existente.id, jaExistia: true });
    expect(await prisma.origemVaga.findMany({ select: { fonte: true, url: true } })).toEqual([{ fonte: 'analisada', url: 'https://vagas.exemplo.test/jobs/7' }]);
  });

  it('sem link, grava "Sem link" e acha a repetida pela empresa e título', async () => {
    const semLink = { idExterno: 'sem-link:1', url: null };
    const primeira = await repositorio.salvar(vaga(semLink));
    expect(await prisma.vaga.findUnique({ where: { id: primeira.vagaId }, select: { url: true, fonte: true } })).toEqual({ url: null, fonte: 'analisada' });
    expect(await repositorio.salvar(vaga({ idExterno: 'sem-link:2', url: null, titulo: 'Desenvolvedora front end júnior' }))).toEqual({ vagaId: primeira.vagaId, jaExistia: true });
    expect(await prisma.vaga.count()).toBe(1);
  });

  it('vaga sem link que já existe em outra fonte ganha a origem, também sem link', async () => {
    const existente = await prisma.vaga.create({
      data: { fonte: 'frontendbr', idExterno: '1', url: 'https://exemplo.test/issue/1', titulo: 'Desenvolvedora Front-end Júnior', empresa: 'Loja Fictícia', descricao: 'x' },
    });
    expect(await repositorio.salvar(vaga({ idExterno: 'sem-link:3', url: null }))).toEqual({ vagaId: existente.id, jaExistia: true });
    expect(await prisma.origemVaga.findMany({ select: { fonte: true, url: true } })).toEqual([{ fonte: 'analisada', url: null }]);
  });

  it('acha pelo link mesmo com outro título', async () => {
    const existente = await prisma.vaga.create({
      data: { fonte: 'manual', idExterno: 'x', url: 'https://vagas.exemplo.test/jobs/7', titulo: 'Outro título', descricao: 'x' },
    });
    expect(await repositorio.buscarMesma('https://vagas.exemplo.test/jobs/7', null, 'Qualquer')).toMatchObject({ id: existente.id, situacao: 'nova' });
  });
});

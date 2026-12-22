import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { esquemaPerfil } from '@radar/contratos';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { criarPrisma } from '../../infra/prisma';
import { urlBancoDeTeste } from '../../testes/url-banco';
import { criarRepositorioCurriculos } from '../curriculos/repositorio';
import { criarServicoCurriculos } from '../curriculos/servico';
import { criarRepositorioPerfil } from '../perfil/repositorio';
import { criarRepositorioVagas } from '../vagas/repositorio';
import { criarServicoVagas } from '../vagas/servico';
import { criarRepositorioRespostas } from './repositorio';
import { criarServicoRespostas } from './servico';

const prisma = criarPrisma(urlBancoDeTeste());
const perfis = criarRepositorioPerfil(prisma);
const vagas = criarServicoVagas(criarRepositorioVagas(prisma), () => Promise.resolve(0));
const perfil = esquemaPerfil.parse({
  nome: 'Juliane Demo',
  anosExperiencia: 1,
  apresentacaoPt: 'Sou a Juliane.',
  habilidades: [
    { nome: 'React', grupo: 'principal' },
    { nome: 'Git', grupo: 'complementar' },
  ],
  idiomas: [{ nome: 'Inglês', nivel: 'basico' }],
  experiencias: [
    { tipo: 'emprego', nome: 'Loja', descricaoPt: 'Telas.', habilidades: ['React', 'Git'] },
    { tipo: 'curso', nome: 'Curso X', habilidades: [] },
  ],
});
const pdf = (texto: string) => Buffer.from(`%PDF-1.7 ${texto}`);

let pasta: string;
let curriculos: ReturnType<typeof criarServicoCurriculos>;
let respostas: ReturnType<typeof criarServicoRespostas>;
let vagaId: number;

beforeAll(async () => {
  pasta = await mkdtemp(join(tmpdir(), 'radar-curriculos-'));
  curriculos = criarServicoCurriculos(criarRepositorioCurriculos(prisma), pasta);
  respostas = criarServicoRespostas(criarRepositorioRespostas(prisma), vagas, perfis, curriculos);
});
beforeEach(async () => {
  await prisma.candidatura.deleteMany();
  await prisma.curriculo.deleteMany();
  await prisma.vaga.deleteMany();
  await prisma.perfil.deleteMany();
  await Promise.all((await readdir(pasta)).map((nome) => rm(join(pasta, nome))));
  await perfis.salvar(perfil);
  const vaga = await vagas.adicionar({ url: 'https://exemplo.com/1', titulo: 'Dev', descricao: 'Vaga para trabalhar com React.' });
  vagaId = vaga.id;
});
afterAll(async () => {
  await rm(pasta, { recursive: true, force: true });
  await prisma.$disconnect();
});

const ler = async (pergunta: string, idioma?: 'pt' | 'en') =>
  (await respostas.preparar(vagaId, idioma)).respostas.find((r) => r.pergunta === pergunta);

it('o perfil volta igual ao que foi salvo, mesmo salvando duas vezes', async () => {
  await perfis.salvar(perfil);
  expect(await perfis.ler()).toEqual(perfil);
});

describe('respostas', () => {
  it('usa o idioma da vaga e aceita trocar', async () => {
    expect(await respostas.preparar(vagaId)).toMatchObject({ idioma: 'pt', idiomaDaVaga: 'pt', curriculo: null });
    expect(await respostas.preparar(vagaId, 'en')).toMatchObject({ idioma: 'en', idiomaDaVaga: 'pt' });
  });

  it('a edição vale só para um idioma e sobrevive a uma mudança no perfil', async () => {
    const edicao = { idioma: 'pt' as const, pergunta: 'apresentacao', texto: 'Oi, sou a Juliane.' };
    expect(await respostas.salvar(vagaId, edicao)).toMatchObject({ texto: 'Oi, sou a Juliane.', editada: true, falta: null });
    await perfis.salvar({ ...perfil, apresentacaoPt: 'Outro texto.', apresentacaoEn: 'I am Juliane.' });
    expect(await ler('apresentacao')).toMatchObject({ texto: 'Oi, sou a Juliane.', editada: true });
    expect(await ler('apresentacao', 'en')).toMatchObject({ texto: 'I am Juliane.', editada: false });
    // Null volta ao gerado, já com o perfil novo.
    expect(await respostas.salvar(vagaId, { ...edicao, texto: null })).toMatchObject({ texto: 'Outro texto.', editada: false });
  });

  it('texto igual ao gerado não conta como edição', async () => {
    await respostas.salvar(vagaId, { idioma: 'pt', pergunta: 'apresentacao', texto: 'Sou a Juliane.\r\n' });
    expect(await prisma.respostaEditada.count()).toBe(0);
  });

  it('guarda o que foi escrito mesmo se a vaga deixa de citar a tecnologia', async () => {
    await respostas.salvar(vagaId, { idioma: 'pt', pergunta: 'experiencia:React', texto: 'Meu texto.' });
    await vagas.editar(vagaId, { descricao: 'Vaga para trabalhar com a equipe.' });
    expect(await ler('experiencia:React')).toMatchObject({ titulo: 'Experiência com React', texto: 'Meu texto.' });
  });

  it('explica pergunta desconhecida, vaga inexistente e falta de perfil', async () => {
    const edicao = { idioma: 'pt' as const, pergunta: 'inventada', texto: 'x' };
    await expect(respostas.salvar(vagaId, edicao)).rejects.toMatchObject({ codigo: 'PERGUNTA_NAO_ENCONTRADA' });
    await expect(respostas.preparar(vagaId + 1)).rejects.toMatchObject({ status: 404 });
    await prisma.perfil.deleteMany();
    await expect(respostas.preparar(vagaId)).rejects.toMatchObject({ codigo: 'SEM_PERFIL' });
  });
});

describe('currículos', () => {
  it('guarda com nome gerado, sugere o mais recente do idioma e devolve o mesmo conteúdo', async () => {
    await curriculos.enviar({ nome: 'antigo.pdf', idioma: 'pt' }, pdf('1'));
    const novo = await curriculos.enviar({ nome: '../../.env', idioma: 'pt' }, pdf('2'));
    await curriculos.enviar({ nome: 'resume.pdf', idioma: 'en' }, pdf('3'));
    expect((await respostas.preparar(vagaId)).curriculo).toEqual(novo);
    expect(await curriculos.baixar(novo.id)).toEqual({ nome: '../../.env.pdf', conteudo: pdf('2') });
    const arquivos = await readdir(pasta);
    expect(arquivos).toHaveLength(3);
    expect(arquivos.every((nome) => /^[0-9a-f-]{36}\.pdf$/.test(nome))).toBe(true);
  });

  it('recusa repetido e tipo errado sem deixar arquivo sobrando', async () => {
    await curriculos.enviar({ nome: 'a.pdf', idioma: 'pt' }, pdf('1'));
    await expect(curriculos.enviar({ nome: 'b.pdf', idioma: 'en' }, pdf('1'))).rejects.toMatchObject({ status: 409 });
    await expect(curriculos.enviar({ nome: 'c.pdf', idioma: 'pt' }, Buffer.from('MZ'))).rejects.toMatchObject({ status: 400 });
    expect(await readdir(pasta)).toHaveLength(1);
  });

  it('apaga o registro e o arquivo, e explica arquivo que sumiu', async () => {
    const um = await curriculos.enviar({ nome: 'a.pdf', idioma: 'pt' }, pdf('1'));
    await curriculos.apagar(um.id);
    expect(await readdir(pasta)).toEqual([]);
    await expect(curriculos.baixar(um.id)).rejects.toMatchObject({ codigo: 'CURRICULO_NAO_ENCONTRADO' });
    const dois = await curriculos.enviar({ nome: 'b.pdf', idioma: 'pt' }, pdf('2'));
    await rm(join(pasta, (await readdir(pasta))[0] ?? ''));
    await expect(curriculos.baixar(dois.id)).rejects.toMatchObject({ codigo: 'ARQUIVO_NAO_ENCONTRADO' });
  });
});

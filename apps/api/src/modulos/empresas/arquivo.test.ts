import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { criarArquivoEmpresas } from './arquivo';

const empresa = { cidade: 'Recife', empresa: 'Exemplo', ondePublica: 'Gupy', link: 'https://exemplo.com/carreiras' };

async function arquivoCom(conteudo: string) {
  const pasta = await mkdtemp(join(tmpdir(), 'empresas-'));
  const caminho = join(pasta, 'empresas.json');
  await writeFile(caminho, conteudo);
  return { caminho, arquivo: criarArquivoEmpresas(caminho) };
}
const ler = async (conteudo: string) => (await arquivoCom(conteudo)).arquivo.ler();

describe('ler empresas.json', () => {
  it('lê a lista versionada no projeto', async () => {
    const empresas = await criarArquivoEmpresas(resolve(import.meta.dirname, '../../../../../empresas.json')).ler();
    expect(empresas.length).toBeGreaterThan(20);
  });

  it('mantém a ordem do arquivo', async () => {
    const lista = [{ ...empresa, empresa: 'B' }, { ...empresa, empresa: 'A' }];
    expect((await ler(JSON.stringify(lista))).map((e) => e.empresa)).toEqual(['B', 'A']);
  });

  it('aceita empresa sem link de carreiras', async () => {
    const semLink = { cidade: empresa.cidade, empresa: empresa.empresa, ondePublica: empresa.ondePublica };
    expect(await ler(JSON.stringify([semLink]))).toEqual([semLink]);
  });

  it.each([
    ['[{', 'não é um JSON válido'],
    [JSON.stringify([empresa, { ...empresa, link: 'javascript:alert(1)' }]), 'item 2, campo link'],
    [JSON.stringify([{ ...empresa, cidade: '' }]), 'item 1, campo cidade'],
    [JSON.stringify([{ ...empresa, campoNovo: 'x' }]), 'item 1'],
  ])('explica o erro do arquivo: %s', async (conteudo, trecho) => {
    const erro: unknown = await ler(conteudo).catch((e: unknown) => e);
    expect(erro).toMatchObject({ status: 500, codigo: 'EMPRESAS_INVALIDAS' });
    expect(erro instanceof Error && erro.message).toContain(trecho);
  });
});

describe('acrescentar empresa', () => {
  it('grava no fim da lista, com o arquivo ainda legível à mão', async () => {
    const { caminho, arquivo } = await arquivoCom(JSON.stringify([empresa]));
    const nova = { ...empresa, empresa: 'Acme Fictícia' };
    expect(await arquivo.acrescentar(nova)).toEqual({ empresa: nova, nova: true });
    const texto = await readFile(caminho, 'utf8');
    expect(texto.split('\n')).toEqual(['[', expect.stringContaining('"Exemplo"'), expect.stringContaining('"Acme Fictícia"'), ']', '']);
    expect((await arquivo.ler()).map((e) => e.empresa)).toEqual(['Exemplo', 'Acme Fictícia']);
  });

  it.each(['ACME FICTICIA', 'acme  fictícia', ' Acme-Fictícia '])('não duplica "%s"', async (nome) => {
    const original = { ...empresa, empresa: 'Acme Fictícia' };
    const { arquivo } = await arquivoCom(JSON.stringify([original]));
    expect(await arquivo.acrescentar({ ...empresa, empresa: nome })).toEqual({ empresa: original, nova: false });
    expect(await arquivo.ler()).toHaveLength(1);
  });

  it('dois pedidos ao mesmo tempo gravam uma vez só', async () => {
    const { arquivo } = await arquivoCom('[]');
    const nova = { ...empresa, empresa: 'Acme Fictícia' };
    const resultados = await Promise.all([arquivo.acrescentar(nova), arquivo.acrescentar({ ...nova, empresa: 'acme ficticia' })]);
    expect(resultados.map((r) => r.nova)).toEqual([true, false]);
    expect(await arquivo.ler()).toHaveLength(1);
  });

  it('não grava por cima de um arquivo com erro', async () => {
    const { caminho, arquivo } = await arquivoCom('[{');
    await expect(arquivo.acrescentar(empresa)).rejects.toMatchObject({ codigo: 'EMPRESAS_INVALIDAS' });
    expect(await readFile(caminho, 'utf8')).toBe('[{');
    // Depois de um erro, a fila continua andando.
    await writeFile(caminho, '[]');
    expect((await arquivo.acrescentar(empresa)).nova).toBe(true);
  });
});

describe('lista opcional, em dados/', () => {
  it('arquivo que ainda não existe é lista vazia, e o primeiro acréscimo cria a pasta', async () => {
    const pasta = await mkdtemp(join(tmpdir(), 'empresas-'));
    const caminho = join(pasta, 'dados', 'empresas-acompanhadas.json');
    const arquivo = criarArquivoEmpresas(caminho, { opcional: true });
    expect(await arquivo.ler()).toEqual([]);
    expect((await arquivo.acrescentar(empresa)).nova).toBe(true);
    expect(await arquivo.ler()).toEqual([empresa]);
  });

  it('a lista curada continua exigindo o arquivo, e o erro diz o nome dele', async () => {
    const pasta = await mkdtemp(join(tmpdir(), 'empresas-'));
    const erro: unknown = await criarArquivoEmpresas(join(pasta, 'empresas.json')).ler().catch((e: unknown) => e);
    expect(erro instanceof Error && erro.message).toBe('O arquivo empresas.json não pôde ser lido.');
  });

  it('o erro de um arquivo com problema diz qual arquivo é', async () => {
    const { caminho } = await arquivoCom('[{');
    const outro = join(caminho, '..', 'empresas-acompanhadas.json');
    await writeFile(outro, '[{');
    const erro: unknown = await criarArquivoEmpresas(outro, { opcional: true }).ler().catch((e: unknown) => e);
    expect(erro instanceof Error && erro.message).toContain('empresas-acompanhadas.json não é um JSON válido');
  });
});

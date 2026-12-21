import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { expect, it } from 'vitest';
import { criarLerEmpresas } from './arquivo';

const empresa = { cidade: 'Recife', empresa: 'Exemplo', ondePublica: 'Gupy', link: 'https://exemplo.com/carreiras' };

async function ler(conteudo: string) {
  const pasta = await mkdtemp(join(tmpdir(), 'empresas-'));
  const caminho = join(pasta, 'empresas.json');
  await writeFile(caminho, conteudo);
  return criarLerEmpresas(caminho)();
}

it('lê a lista versionada no projeto', async () => {
  const empresas = await criarLerEmpresas(resolve(import.meta.dirname, '../../../../../empresas.json'))();
  expect(empresas.length).toBeGreaterThan(20);
});

it('mantém a ordem do arquivo', async () => {
  const lista = [{ ...empresa, empresa: 'B' }, { ...empresa, empresa: 'A' }];
  expect((await ler(JSON.stringify(lista))).map((e) => e.empresa)).toEqual(['B', 'A']);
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

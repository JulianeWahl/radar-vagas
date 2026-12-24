import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { criarAvisosDeEmpresas } from './avisos';

let pasta: string;
beforeEach(async () => {
  pasta = await mkdtemp(join(tmpdir(), 'radar-avisos-'));
});
afterEach(() => rm(pasta, { recursive: true, force: true }));

describe('avisos das empresas em dados/', () => {
  it('sem arquivo, nada escolhido; grava e lê de volta, sem perder as outras escolhas', async () => {
    const caminho = join(pasta, 'sub', 'empresas-avisos.json');
    const avisos = criarAvisosDeEmpresas(caminho);
    expect(await avisos.ler()).toEqual({});
    await Promise.all([avisos.gravar('papelaria ficticia', false), avisos.gravar('beta exemplo', true)]);
    expect(await avisos.ler()).toEqual({ 'papelaria ficticia': false, 'beta exemplo': true });
    expect(JSON.parse(await readFile(caminho, 'utf8'))).toEqual({ 'papelaria ficticia': false, 'beta exemplo': true });
  });

  it('arquivo estragado vale como nada escolhido', async () => {
    const caminho = join(pasta, 'empresas-avisos.json');
    await writeFile(caminho, '{ não é json');
    expect(await criarAvisosDeEmpresas(caminho).ler()).toEqual({});
  });
});

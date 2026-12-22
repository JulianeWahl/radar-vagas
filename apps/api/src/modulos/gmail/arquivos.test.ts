import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { criarArquivosGmail } from './arquivos';

let pasta: string;
beforeEach(async () => {
  pasta = await mkdtemp(join(tmpdir(), 'radar-gmail-'));
});
afterEach(async () => {
  await rm(pasta, { recursive: true, force: true });
});

describe('arquivos do Gmail', () => {
  it('sem arquivos, não há credencial nem token', async () => {
    const arquivos = criarArquivosGmail(pasta);
    await expect(arquivos.lerCredencial()).resolves.toBeNull();
    await expect(arquivos.lerToken()).resolves.toBeNull();
  });

  it('lê a credencial de um app para computador', async () => {
    await writeFile(join(pasta, 'gmail-credencial.json'), JSON.stringify({ installed: { client_id: 'id-ficticio', client_secret: 'segredo-ficticio' } }));
    await expect(criarArquivosGmail(pasta).lerCredencial()).resolves.toEqual({ clientId: 'id-ficticio', clientSecret: 'segredo-ficticio' });
  });

  it('explica quando a credencial é de aplicativo da web, sem mostrar o conteúdo', async () => {
    await writeFile(join(pasta, 'gmail-credencial.json'), JSON.stringify({ web: { client_id: 'id-ficticio', client_secret: 'segredo-ficticio' } }));
    const erro = await criarArquivosGmail(pasta).lerCredencial().catch((e: unknown) => e);
    expect(String(erro)).toContain('App para computador');
    expect(String(erro)).not.toContain('segredo-ficticio');
  });

  it('não mostra o conteúdo quando o arquivo não é JSON', async () => {
    await writeFile(join(pasta, 'gmail-credencial.json'), 'segredo-ficticio');
    const erro = await criarArquivosGmail(pasta).lerCredencial().catch((e: unknown) => e);
    expect(String(erro)).toContain('não é um JSON válido');
    expect(String(erro)).not.toContain('segredo-ficticio');
  });

  it('guarda, lê e apaga o token', async () => {
    const arquivos = criarArquivosGmail(join(pasta, 'nova'));
    await arquivos.salvarToken({ refreshToken: 'renovacao-ficticia', conta: 'ana.alertas@example.com' });
    await expect(arquivos.lerToken()).resolves.toEqual({ refreshToken: 'renovacao-ficticia', conta: 'ana.alertas@example.com' });
    await arquivos.apagarToken();
    await expect(arquivos.lerToken()).resolves.toBeNull();
    await expect(arquivos.apagarToken()).resolves.toBeUndefined();
  });

  it('trata um token estragado como desconectado', async () => {
    await writeFile(join(pasta, 'gmail-token.json'), JSON.stringify({ refreshToken: '' }));
    await expect(criarArquivosGmail(pasta).lerToken()).resolves.toBeNull();
    expect(await readFile(join(pasta, 'gmail-token.json'), 'utf8')).toContain('refreshToken');
  });
});

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// O radar só LÊ o Discord, com um bot seu: nunca envia, apaga, edita, reage nem entra em servidor.
const RAIZ = resolve(import.meta.dirname, '../..');

function arquivos(pasta: string): string[] {
  return readdirSync(pasta).flatMap((nome) => {
    const caminho = join(pasta, nome);
    if (nome === 'gerado' || nome === 'node_modules') return [];
    return statSync(caminho).isDirectory() ? arquivos(caminho) : caminho.endsWith('.ts') && !caminho.endsWith('.test.ts') ? [caminho] : [];
  });
}

describe('limites do Discord', () => {
  it('só o cliente fala com a API do Discord, e ninguém usa biblioteca de bot', () => {
    const falam = arquivos(RAIZ)
      .filter((arquivo) => /discord\.com\/api|from 'discord\.js'|from '@discordjs\//.test(readFileSync(arquivo, 'utf8')))
      .map((arquivo) => relative(RAIZ, arquivo).replaceAll('\\', '/'));
    expect(falam).toEqual(['modulos/discord/cliente.ts']);
  });

  it('o cliente só faz GET', () => {
    const texto = readFileSync(join(RAIZ, 'modulos/discord/cliente.ts'), 'utf8');
    const metodos = [...texto.matchAll(/method:\s*'(\w+)'/g)].map(([, metodo]) => metodo);
    expect(metodos.length).toBeGreaterThan(0);
    expect(metodos.every((metodo) => metodo === 'GET')).toBe(true);
    expect(texto).not.toMatch(/'(POST|PUT|PATCH|DELETE)'|\/reactions|\/invites|\/guilds\/[^']*\/members|gateway/i);
  });

  it('o token fica no .env, que não entra no Git, e não vai para o log', () => {
    const ignorados = readFileSync(join(RAIZ, '../../../.gitignore'), 'utf8').split(/\r?\n/);
    expect(ignorados).toContain('.env');
    for (const arquivo of arquivos(join(RAIZ, 'modulos/discord'))) {
      expect(readFileSync(arquivo, 'utf8')).not.toMatch(/registrarErro\([^)]*token|console\.\w+\([^)]*token/i);
    }
  });
});

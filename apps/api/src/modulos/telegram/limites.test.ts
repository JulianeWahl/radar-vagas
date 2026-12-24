import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// O radar só LÊ o Telegram: nunca envia, responde, entra, sai de grupo nem marca como lido.
// Este teste confere os métodos do mtcute usados no código e quem pode importá-lo.
const RAIZ = resolve(import.meta.dirname, '../..');
const PERMITIDOS = new Set(['connect', 'getMe', 'destroy', 'iterDialogs', 'iterHistory', 'getChat', 'logOut', 'start', 'input']);
const PODEM_IMPORTAR = ['modulos/telegram/cliente.ts', 'scripts/telegram-entrar.ts'];

function arquivos(pasta: string): string[] {
  return readdirSync(pasta).flatMap((nome) => {
    const caminho = join(pasta, nome);
    if (nome === 'gerado' || nome === 'node_modules') return [];
    return statSync(caminho).isDirectory() ? arquivos(caminho) : caminho.endsWith('.ts') && !caminho.endsWith('.test.ts') ? [caminho] : [];
  });
}

describe('limites do Telegram', () => {
  it('a sessão e as chaves ficam em dados/, fora do Git', () => {
    const ignorados = readFileSync(join(RAIZ, '../../../.gitignore'), 'utf8').split(/\r?\n/);
    expect(ignorados).toContain('dados/');
    expect(ignorados).toContain('*.sqlite');
  });

  it('só dois arquivos importam o mtcute', () => {
    const importam = arquivos(RAIZ)
      .filter((arquivo) => /from '@mtcute\//.test(readFileSync(arquivo, 'utf8')))
      .map((arquivo) => relative(RAIZ, arquivo).replaceAll('\\', '/'));
    expect(importam.sort()).toEqual(PODEM_IMPORTAR);
  });

  it.each(PODEM_IMPORTAR)('%s só usa métodos de leitura e de sessão', (arquivo) => {
    const texto = readFileSync(join(RAIZ, arquivo), 'utf8');
    const usados = [...texto.matchAll(/\btg\.(\w+)/g)].map(([, metodo]) => metodo ?? '');
    expect(usados.length).toBeGreaterThan(0);
    expect(usados.filter((metodo) => !PERMITIDOS.has(metodo))).toEqual([]);
    // Sem chamar o Telegram por fora dos métodos prontos.
    expect(texto).not.toMatch(/\.call\(|\binvoke\(|sendText|sendMessage|joinChat|leaveChat|readHistory|forwardMessages|replyText/);
  });
});

import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// As regras da extensão também valem como teste: se alguém escrever um clique ou um envio, o teste falha.
const pasta = import.meta.dirname;
const codigo = readdirSync(pasta)
  .filter((nome) => nome.endsWith('.ts') && !nome.endsWith('.test.ts'))
  .map((nome) => ({ nome, texto: readFileSync(resolve(pasta, nome), 'utf8') }));

describe('limites da extensão', () => {
  it.each([
    ['clicar', /\.click\s*\(/],
    ['enviar formulário', /\.(submit|requestSubmit)\s*\(/],
    ['simular mouse, teclado ou envio', /new\s+(Mouse|Pointer|Keyboard|Submit)Event/],
    ['navegar', /location\.(assign|replace|href\s*=)|window\.open\s*\(|chrome\.tabs\.(create|update)\s*\(/],
    ['ler cookie ou senha', /document\.cookie|chrome\.cookies|type\s*===?\s*['"]password['"]\s*\)?\s*\.value/],
    ['falar com outro servidor', /fetch\(\s*['"`](?!http:\/\/127\.0\.0\.1)/],
  ])('nunca %s', (_regra, proibido) => {
    const achados = codigo.filter(({ texto }) => proibido.test(texto)).map(({ nome }) => nome);
    expect(achados).toEqual([]);
  });

  it('o único fetch vai para 127.0.0.1', () => {
    const chamadas = codigo.flatMap(({ texto }) => texto.match(/fetch\(\s*[^,)]+/g) ?? []);
    expect(chamadas).toEqual(['fetch(`http://127.0.0.1:${porta}/api/extensao/preenchimento`']);
  });
});

import { describe, expect, it } from 'vitest';
import { bloqueioDoSite } from './sites';

const ligada = { gupyLigada: true };
const desligada = { gupyLigada: false };

describe('bloqueioDoSite', () => {
  it.each(['https://boards.greenhouse.exemplo.test/exemplo/jobs/1', 'https://jobs.lever.exemplo.test/exemplo/abc', 'http://127.0.0.1:5180/simples.html'])(
    'libera %s',
    (url) => {
      expect(bloqueioDoSite(url, ligada)).toBeNull();
    },
  );

  it.each(['https://www.linkedin.com/jobs/view/1', 'https://br.linkedin.com/jobs'])('bloqueia o LinkedIn sempre: %s', (url) => {
    expect(bloqueioDoSite(url, ligada)).toContain('LinkedIn');
    expect(bloqueioDoSite(url, desligada)).toContain('LinkedIn');
  });

  it('a Gupy segue a opção das configurações', () => {
    expect(bloqueioDoSite('https://exemplo.gupy.io/jobs/1', ligada)).toBeNull();
    expect(bloqueioDoSite('https://exemplo.gupy.io/jobs/1', desligada)).toContain('desligada nas configurações');
    expect(bloqueioDoSite('https://gupy.io', desligada)).toContain('Gupy');
  });

  it.each([
    ['chrome://extensions', 'http ou https'],
    [undefined, 'endereço'],
  ])('bloqueia %s', (url, trecho) => {
    expect(bloqueioDoSite(url, ligada)).toContain(trecho);
  });

  it('não confunde domínio parecido', () => {
    expect(bloqueioDoSite('https://linkedin.com.exemplo.test/vaga', ligada)).toBeNull();
    expect(bloqueioDoSite('https://gupy.io.exemplo.test/vaga', desligada)).toBeNull();
  });
});

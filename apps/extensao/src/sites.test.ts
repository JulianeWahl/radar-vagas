import { describe, expect, it } from 'vitest';
import { bloqueioDoSite } from './sites';

describe('bloqueioDoSite', () => {
  it.each(['https://boards.greenhouse.exemplo.test/exemplo/jobs/1', 'https://jobs.lever.exemplo.test/exemplo/abc', 'http://127.0.0.1:5180/simples.html'])(
    'libera %s',
    (url) => {
      expect(bloqueioDoSite(url)).toBeNull();
    },
  );

  it.each([
    ['https://www.linkedin.com/jobs/view/1', 'LinkedIn'],
    ['https://br.linkedin.com/jobs', 'LinkedIn'],
    ['https://exemplo.gupy.io/jobs/1', 'Gupy'],
    ['chrome://extensions', 'http ou https'],
    [undefined, 'endereço'],
  ])('bloqueia %s', (url, trecho) => {
    expect(bloqueioDoSite(url)).toContain(trecho);
  });

  it('não confunde domínio parecido', () => {
    expect(bloqueioDoSite('https://linkedin.com.exemplo.test/vaga')).toBeNull();
  });
});

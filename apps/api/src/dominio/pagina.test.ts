import { describe, expect, it } from 'vitest';
import { mesmaPagina } from './pagina';

describe('mesmaPagina', () => {
  it.each([
    ['https://jobs.lever.exemplo.test/exemplo/abc-123/apply', 'https://jobs.lever.exemplo.test/exemplo/abc-123'],
    ['https://boards.greenhouse.exemplo.test/exemplo/jobs/42#app', 'https://boards.greenhouse.exemplo.test/exemplo/jobs/42?gh_src=x'],
    ['https://www.exemplo.test/vagas/dev/', 'https://exemplo.test/Vagas/Dev'],
    ['http://exemplo.test/form', 'https://exemplo.test/form'],
  ])('bate: %s com %s', (aba, link) => {
    expect(mesmaPagina(aba, link)).toBe(true);
  });

  it.each([
    ['https://jobs.lever.exemplo.test/exemplo/abc-1234', 'https://jobs.lever.exemplo.test/exemplo/abc-123'],
    ['https://outro.test/exemplo/abc-123', 'https://jobs.lever.exemplo.test/exemplo/abc-123'],
    ['https://jobs.lever.exemplo.test/exemplo', 'https://jobs.lever.exemplo.test/exemplo/abc-123'],
    ['chrome://extensions', 'https://exemplo.test'],
    ['não é endereço', 'https://exemplo.test'],
  ])('não bate: %s com %s', (aba, link) => {
    expect(mesmaPagina(aba, link)).toBe(false);
  });
});

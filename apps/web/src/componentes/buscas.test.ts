import { expect, it } from 'vitest';
import { BUSCAS_PADRAO, esquemaBuscaRapida, urlDaBusca } from '@radar/contratos';

it('monta as buscas do LinkedIn com júnior, Brasil e últimas 24 horas', () => {
  const vagas = new URL(urlDaBusca({ site: 'linkedin_vagas', termos: 'full stack' }));
  expect(vagas.origin + vagas.pathname).toBe('https://www.linkedin.com/jobs/search/');
  expect(Object.fromEntries(vagas.searchParams)).toMatchObject({ keywords: 'full stack', location: 'Brasil', f_E: '2', f_TPR: 'r86400' });

  const posts = new URL(urlDaBusca({ site: 'linkedin_posts', termos: '"vaga júnior" react' }));
  expect(posts.pathname).toBe('/search/results/content/');
  expect(Object.fromEntries(posts.searchParams)).toMatchObject({ keywords: '"vaga júnior" react', datePosted: '"past-24h"' });
});

it('monta Gupy e Indeed, e codifica os termos', () => {
  expect(urlDaBusca({ site: 'gupy', termos: 'desenvolvedor júnior' })).toBe('https://portal.gupy.io/job-search/term=desenvolvedor%20j%C3%BAnior');
  expect(new URL(urlDaBusca({ site: 'indeed', termos: 'dev & qa' })).searchParams.get('q')).toBe('dev & qa');
});

it('as buscas padrão passam no esquema e têm LinkedIn de vagas e de posts', () => {
  expect(BUSCAS_PADRAO.every((b) => esquemaBuscaRapida.safeParse(b).success)).toBe(true);
  expect(new Set(BUSCAS_PADRAO.map((b) => b.site))).toEqual(new Set(['linkedin_vagas', 'linkedin_posts', 'gupy', 'indeed', 'linkedin_curitiba', 'indeed_curitiba']));
});

it('as buscas de Curitiba fixam o local e, no LinkedIn, o híbrido e o presencial', () => {
  const linkedin = new URL(urlDaBusca({ site: 'linkedin_curitiba', termos: 'desenvolvedor' }));
  expect(linkedin.origin + linkedin.pathname).toBe('https://www.linkedin.com/jobs/search/');
  expect(Object.fromEntries(linkedin.searchParams)).toMatchObject({
    keywords: 'desenvolvedor',
    location: 'Curitiba, Paraná, Brasil',
    f_WT: '1,3',
    f_E: '2',
  });
  const indeed = new URL(urlDaBusca({ site: 'indeed_curitiba', termos: 'desenvolvedor júnior' }));
  expect(Object.fromEntries(indeed.searchParams)).toMatchObject({ q: 'desenvolvedor júnior', l: 'Curitiba, PR', fromage: '7' });
});

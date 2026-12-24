import { z } from 'zod';

/**
 * Buscas prontas que só abrem uma aba no seu navegador. O radar nunca lê, raspa nem entra nessas páginas:
 * monta o endereço e pronto. O que você achar lá vai para "Analisar vaga".
 */
export const esquemaSiteDeBusca = z.enum(['linkedin_vagas', 'linkedin_posts', 'gupy', 'indeed', 'linkedin_curitiba', 'indeed_curitiba']);
export type SiteDeBusca = z.infer<typeof esquemaSiteDeBusca>;

export const NOME_DO_SITE_DE_BUSCA: Record<SiteDeBusca, string> = {
  linkedin_vagas: 'LinkedIn, vagas das últimas 24 horas',
  linkedin_posts: 'LinkedIn, posts das últimas 24 horas',
  gupy: 'Gupy',
  indeed: 'Indeed Brasil, últimas 24 horas',
  linkedin_curitiba: 'LinkedIn, Curitiba, híbrido e presencial, últimos 7 dias',
  indeed_curitiba: 'Indeed, Curitiba e arredores, últimos 7 dias',
};

export const esquemaBuscaRapida = z.object({
  /** O texto do botão. */
  nome: z.string().trim().min(1, 'Dê um nome ao botão.').max(60, 'Use até 60 caracteres.'),
  site: esquemaSiteDeBusca,
  termos: z.string().trim().min(1, 'Escreva o que buscar.').max(150, 'Use até 150 caracteres.'),
});
export type BuscaRapida = z.infer<typeof esquemaBuscaRapida>;

export const BUSCAS_PADRAO: BuscaRapida[] = [
  { nome: 'React júnior', site: 'linkedin_vagas', termos: 'react' },
  { nome: 'Node júnior', site: 'linkedin_vagas', termos: 'node' },
  { nome: 'TypeScript júnior', site: 'linkedin_vagas', termos: 'typescript' },
  { nome: 'Full stack júnior', site: 'linkedin_vagas', termos: 'full stack' },
  { nome: '"vaga júnior" React', site: 'linkedin_posts', termos: '"vaga júnior" react' },
  { nome: '"vaga júnior" Node', site: 'linkedin_posts', termos: '"vaga júnior" node' },
  { nome: '"vaga júnior" TypeScript', site: 'linkedin_posts', termos: '"vaga júnior" typescript' },
  { nome: '"vaga júnior" full stack', site: 'linkedin_posts', termos: '"vaga júnior" "full stack"' },
  { nome: 'Desenvolvedor júnior', site: 'gupy', termos: 'desenvolvedor júnior' },
  { nome: 'React', site: 'gupy', termos: 'react' },
  { nome: 'Desenvolvedor júnior remoto', site: 'indeed', termos: 'desenvolvedor júnior remoto' },
  { nome: 'Desenvolvedor em Curitiba (híbrido ou presencial)', site: 'linkedin_curitiba', termos: 'desenvolvedor' },
  { nome: 'Desenvolvedor júnior em Curitiba', site: 'indeed_curitiba', termos: 'desenvolvedor júnior' },
];

/** O endereço da busca. Só monta o link: quem abre a página é você, no seu navegador. */
export function urlDaBusca({ site, termos }: Pick<BuscaRapida, 'site' | 'termos'>): string {
  const q = encodeURIComponent(termos.trim());
  switch (site) {
    // f_E=2: nível de entrada (júnior). f_TPR=r86400: últimas 24 horas. geoId 106057199: Brasil.
    case 'linkedin_vagas':
      return `https://www.linkedin.com/jobs/search/?keywords=${q}&location=Brasil&geoId=106057199&f_E=2&f_TPR=r86400&sortBy=DD`;
    case 'linkedin_posts':
      return `https://www.linkedin.com/search/results/content/?keywords=${q}&datePosted=%22past-24h%22&sortBy=%22date_posted%22`;
    case 'gupy':
      return `https://portal.gupy.io/job-search/term=${q}`;
    // fromage=1: publicadas no último dia.
    case 'indeed':
      return `https://br.indeed.com/jobs?q=${q}&fromage=1&sort=date`;
    // f_WT=1,3: presencial e híbrido. f_TPR=r604800: últimos 7 dias, porque numa cidade só há menos vagas por dia.
    case 'linkedin_curitiba':
      return `https://www.linkedin.com/jobs/search/?keywords=${q}&location=${encodeURIComponent('Curitiba, Paraná, Brasil')}&f_E=2&f_WT=1%2C3&f_TPR=r604800&sortBy=DD`;
    // O Indeed não tem um filtro público estável de híbrido: o local Curitiba já deixa de fora as remotas de outros lugares.
    case 'indeed_curitiba':
      return `https://br.indeed.com/jobs?q=${q}&l=${encodeURIComponent('Curitiba, PR')}&radius=25&fromage=7&sort=date`;
  }
}

const LINKEDIN = 'O radar não preenche formulários no LinkedIn. Lá, a candidatura é sempre feita à mão.';
const GUPY_DESLIGADA = 'A Gupy está desligada nas configurações da extensão. Para preencher aqui, ligue em Configurações.';

const doDominio = (site: string, dominio: string) => site === dominio || site.endsWith(`.${dominio}`);

/** Null quando o radar pode preencher a página; senão, o motivo para mostrar no painel. O LinkedIn fica sempre de fora. */
export function bloqueioDoSite(endereco: string | undefined, { gupyLigada }: { gupyLigada: boolean }): string | null {
  if (!endereco || !URL.canParse(endereco)) {
    return 'Não consegui ler o endereço desta aba. Abra a página da vaga e clique no ícone do radar.';
  }
  const url = new URL(endereco);
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    return 'O radar só preenche páginas da web, com endereço http ou https.';
  }
  const site = url.hostname.toLowerCase();
  if (doDominio(site, 'linkedin.com')) return LINKEDIN;
  if (doDominio(site, 'gupy.io') && !gupyLigada) return GUPY_DESLIGADA;
  return null;
}

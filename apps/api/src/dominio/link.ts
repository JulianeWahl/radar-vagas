const RASTREIO = /^(utm_.+|trk|trackingid|refid|ref|gclid|fbclid|jobboardsource|src)$/i;

// O mesmo anúncio chega com links diferentes; a forma normalizada é o id da vaga colada.
export function normalizarLink(link: string): string {
  const url = new URL(link);
  url.hash = '';
  url.username = '';
  url.password = '';

  if (url.hostname === 'linkedin.com' || url.hostname.endsWith('.linkedin.com')) {
    const id = /\/jobs\/view\/(?:[^/]*-)?(\d+)/.exec(url.pathname)?.[1] ?? url.searchParams.get('currentJobId');
    if (id && /^\d+$/.test(id)) return `https://www.linkedin.com/jobs/view/${id}`;
  }

  // Na InHire, o que vem depois do "?" só diz quem indicou.
  if (url.hostname.endsWith('.inhire.app')) url.search = '';

  for (const nome of [...url.searchParams.keys()]) {
    if (RASTREIO.test(nome)) url.searchParams.delete(nome);
  }
  url.searchParams.sort();
  url.pathname = url.pathname.replace(/(.)\/+$/, '$1');
  return url.toString();
}

const CONTATO = /(^|\.)(wa\.me|t\.me|whatsapp\.com)$/;
const LINK_DE_VAGA = /[/?&_-](jobs?|vagas?|careers?|positions?|apply|candidat\w*)\b/i;

/**
 * O link em que a candidatura é feita, ou null na dúvida. Anúncios também trazem a página da empresa e
 * formulários gerais, que vagas diferentes compartilham.
 */
export function acharLinkDeCandidatura(descricao: string): string | null {
  const achados = (descricao.match(/https?:\/\/[^\s<>()"]+/g) ?? [])
    .map((link) => link.replace(/[.,;:!]+$/, ''))
    .filter((link) => URL.canParse(link))
    .map(normalizarLink);
  const links = [...new Set(achados)].filter((link) => {
    const { hostname, pathname, search } = new URL(link);
    return !CONTATO.test(hostname) && (pathname !== '/' || search !== '');
  });
  const deVaga = links.filter((link) => {
    const { pathname, search } = new URL(link);
    return LINK_DE_VAGA.test(pathname + search);
  });
  const candidatos = deVaga.length > 0 ? deVaga : links;
  return candidatos.length === 1 ? (candidatos[0] ?? null) : null;
}

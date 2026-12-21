const RASTREIO = /^(utm_.+|trk|trackingid|refid|ref|gclid|fbclid|jobboardsource)$/i;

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

  for (const nome of [...url.searchParams.keys()]) {
    if (RASTREIO.test(nome)) url.searchParams.delete(nome);
  }
  url.searchParams.sort();
  url.pathname = url.pathname.replace(/(.)\/+$/, '$1');
  return url.toString();
}

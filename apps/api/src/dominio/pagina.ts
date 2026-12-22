/**
 * A aba é a página da vaga quando tem o mesmo site e o caminho começa pelo do link.
 * Assim "/empresa/123/apply" bate com o link "/empresa/123", mas "/empresa/1234" não.
 */
export function mesmaPagina(urlDaAba: string, link: string): boolean {
  const aba = ler(urlDaAba);
  const vaga = ler(link);
  if (!aba || !vaga || aba.site !== vaga.site) return false;
  return vaga.caminho === '' || aba.caminho === vaga.caminho || aba.caminho.startsWith(`${vaga.caminho}/`);
}

function ler(endereco: string): { site: string; caminho: string } | null {
  if (!URL.canParse(endereco)) return null;
  const url = new URL(endereco);
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  return {
    site: url.hostname.toLowerCase().replace(/^www\./, ''),
    caminho: decodeURIComponent(url.pathname).toLowerCase().replace(/\/+$/, ''),
  };
}

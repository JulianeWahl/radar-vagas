/** Sites em que o radar não preenche nada, nem com o seu clique. */
const BLOQUEADOS: { dominio: string; mensagem: string }[] = [
  { dominio: 'linkedin.com', mensagem: 'O radar não preenche formulários no LinkedIn. Lá, a candidatura é sempre feita à mão.' },
  { dominio: 'gupy.io', mensagem: 'A Gupy entra numa etapa seguinte da extensão. Por enquanto, preencha à mão.' },
];

/** Null quando o radar pode preencher a página; senão, o motivo para mostrar no painel. */
export function bloqueioDoSite(endereco: string | undefined): string | null {
  if (!endereco || !URL.canParse(endereco)) {
    return 'Não consegui ler o endereço desta aba. Abra a página da vaga e clique no ícone do radar.';
  }
  const url = new URL(endereco);
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    return 'O radar só preenche páginas da web, com endereço http ou https.';
  }
  const site = url.hostname.toLowerCase();
  const bloqueio = BLOQUEADOS.find(({ dominio }) => site === dominio || site.endsWith(`.${dominio}`));
  return bloqueio?.mensagem ?? null;
}

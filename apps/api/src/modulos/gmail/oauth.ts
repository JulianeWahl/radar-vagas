import { createHash, randomBytes } from 'node:crypto';

export const ESCOPO_GMAIL = 'https://www.googleapis.com/auth/gmail.readonly';

/**
 * PKCE: o radar guarda o verificador e manda ao Google só o resumo dele. Quem pegar o código de
 * retorno no caminho não consegue trocá-lo por um token sem o verificador.
 */
export function criarPkce(): { verificador: string; desafio: string } {
  const verificador = randomBytes(32).toString('base64url');
  return { verificador, desafio: createHash('sha256').update(verificador).digest('base64url') };
}

export function criarEstado(): string {
  return randomBytes(16).toString('base64url');
}

export function montarUrlDeAutorizacao(pedido: {
  clientId: string;
  redirectUri: string;
  estado: string;
  desafio: string;
  conta: string;
}): string {
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.search = new URLSearchParams({
    client_id: pedido.clientId,
    redirect_uri: pedido.redirectUri,
    response_type: 'code',
    scope: ESCOPO_GMAIL,
    code_challenge: pedido.desafio,
    code_challenge_method: 'S256',
    state: pedido.estado,
    // offline traz o token de renovação; consent garante que ele venha mesmo numa segunda conexão.
    access_type: 'offline',
    prompt: 'consent',
    login_hint: pedido.conta,
  }).toString();
  return url.toString();
}

/** O Google devolve os escopos concedidos separados por espaço. Só a leitura do Gmail é aceita. */
export function concedeuSoLeitura(escopos: string): boolean {
  const lista = escopos.split(' ').filter(Boolean);
  return lista.length === 1 && lista[0] === ESCOPO_GMAIL;
}

export function mesmaConta(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

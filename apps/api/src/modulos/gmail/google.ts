import { z } from 'zod';
import { buscarJson } from '../../infra/http';
import type { Credencial } from './arquivos';

export type TokenNovo = { accessToken: string; expiraEmSegundos: number; refreshToken: string | null; escopos: string };

export type ClienteGoogle = {
  trocarCodigo(pedido: { credencial: Credencial; codigo: string; verificador: string; redirectUri: string }): Promise<TokenNovo>;
  renovar(credencial: Credencial, refreshToken: string): Promise<TokenNovo>;
  /** Devolve falso se o Google não confirmou. */
  revogar(token: string): Promise<boolean>;
  contaDoToken(accessToken: string): Promise<string>;
  listarMensagens(accessToken: string, busca: string, maximo: number): Promise<string[]>;
  /** O e-mail inteiro, como chegou, com cabeçalhos e anexos. */
  lerMensagemBruta(accessToken: string, id: string): Promise<Buffer>;
};

const URL_TOKEN = 'https://oauth2.googleapis.com/token';
const URL_GMAIL = 'https://gmail.googleapis.com/gmail/v1/users/me';

const esquemaToken = z.object({
  access_token: z.string().min(1),
  expires_in: z.number(),
  refresh_token: z.string().min(1).optional(),
  scope: z.string(),
});
const esquemaPerfil = z.object({ emailAddress: z.email() });
const esquemaLista = z.object({ messages: z.array(z.object({ id: z.string() })).optional() });
const esquemaBruta = z.object({ raw: z.string() });

function paraToken(resposta: z.infer<typeof esquemaToken>): TokenNovo {
  return {
    accessToken: resposta.access_token,
    expiraEmSegundos: resposta.expires_in,
    refreshToken: resposta.refresh_token ?? null,
    escopos: resposta.scope,
  };
}

const autorizacao = (accessToken: string) => ({ cabecalhos: { Authorization: `Bearer ${accessToken}` } });

export const clienteGoogle: ClienteGoogle = {
  async trocarCodigo({ credencial, codigo, verificador, redirectUri }) {
    const formulario = new URLSearchParams({
      code: codigo,
      client_id: credencial.clientId,
      client_secret: credencial.clientSecret,
      code_verifier: verificador,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    });
    return paraToken(await buscarJson(URL_TOKEN, esquemaToken, { formulario }));
  },

  async renovar(credencial, refreshToken) {
    const formulario = new URLSearchParams({
      refresh_token: refreshToken,
      client_id: credencial.clientId,
      client_secret: credencial.clientSecret,
      grant_type: 'refresh_token',
    });
    return paraToken(await buscarJson(URL_TOKEN, esquemaToken, { formulario }));
  },

  async revogar(token) {
    try {
      const resposta = await fetch('https://oauth2.googleapis.com/revoke', {
        method: 'POST',
        body: new URLSearchParams({ token }),
        signal: AbortSignal.timeout(15_000),
      });
      return resposta.ok;
    } catch {
      // Sem resposta do Google: quem chamou avisa que a revogação não foi confirmada.
      return false;
    }
  },

  async contaDoToken(accessToken) {
    return (await buscarJson(`${URL_GMAIL}/profile`, esquemaPerfil, autorizacao(accessToken))).emailAddress;
  },

  async listarMensagens(accessToken, busca, maximo) {
    const url = `${URL_GMAIL}/messages?${new URLSearchParams({ q: busca, maxResults: String(maximo) }).toString()}`;
    const lista = await buscarJson(url, esquemaLista, autorizacao(accessToken));
    return (lista.messages ?? []).map(({ id }) => id);
  },

  async lerMensagemBruta(accessToken, id) {
    const url = `${URL_GMAIL}/messages/${encodeURIComponent(id)}?format=raw`;
    const { raw } = await buscarJson(url, esquemaBruta, autorizacao(accessToken));
    return Buffer.from(raw, 'base64url');
  },
};

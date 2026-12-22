import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { concedeuSoLeitura, criarPkce, ESCOPO_GMAIL, mesmaConta, montarUrlDeAutorizacao } from './oauth';

describe('criarPkce', () => {
  it('manda ao Google o resumo SHA-256 do verificador, e cada login tem o seu', () => {
    const { verificador, desafio } = criarPkce();
    expect(desafio).toBe(createHash('sha256').update(verificador).digest('base64url'));
    expect(verificador).toMatch(/^[\w-]{43}$/);
    expect(criarPkce().verificador).not.toBe(verificador);
  });
});

describe('montarUrlDeAutorizacao', () => {
  it('pede só a leitura do Gmail, com PKCE, estado e a conta esperada', () => {
    const url = new URL(
      montarUrlDeAutorizacao({
        clientId: 'cliente-ficticio',
        redirectUri: 'http://127.0.0.1:5173/api/gmail/retorno',
        estado: 'estado-1',
        desafio: 'desafio-1',
        conta: 'ana.alertas@example.com',
      }),
    );
    expect(url.origin + url.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      client_id: 'cliente-ficticio',
      redirect_uri: 'http://127.0.0.1:5173/api/gmail/retorno',
      response_type: 'code',
      scope: ESCOPO_GMAIL,
      code_challenge: 'desafio-1',
      code_challenge_method: 'S256',
      state: 'estado-1',
      access_type: 'offline',
      prompt: 'consent',
      login_hint: 'ana.alertas@example.com',
    });
  });
});

describe('concedeuSoLeitura', () => {
  it('aceita só o escopo de leitura do Gmail, sozinho', () => {
    expect(concedeuSoLeitura(ESCOPO_GMAIL)).toBe(true);
    expect(concedeuSoLeitura(` ${ESCOPO_GMAIL} `)).toBe(true);
    expect(concedeuSoLeitura(`${ESCOPO_GMAIL} https://www.googleapis.com/auth/gmail.send`)).toBe(false);
    expect(concedeuSoLeitura('https://mail.google.com/')).toBe(false);
    expect(concedeuSoLeitura('')).toBe(false);
  });
});

describe('mesmaConta', () => {
  it('ignora maiúsculas e espaços', () => {
    expect(mesmaConta(' Ana.Alertas@Example.com', 'ana.alertas@example.com')).toBe(true);
    expect(mesmaConta('outra@example.com', 'ana.alertas@example.com')).toBe(false);
  });
});

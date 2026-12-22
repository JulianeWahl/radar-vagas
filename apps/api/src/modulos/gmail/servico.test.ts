import { describe, expect, it, vi } from 'vitest';
import { ErroFonte } from '../../infra/http';
import type { ArquivosGmail, TokenSalvo } from './arquivos';
import type { ClienteGoogle, TokenNovo } from './google';
import { ESCOPO_GMAIL } from './oauth';
import { criarServicoGmail } from './servico';

const CONTA = 'ana.alertas@example.com';
const CREDENCIAL = { clientId: 'id-ficticio', clientSecret: 'segredo-ficticio' };
const TOKEN_NOVO: TokenNovo = { accessToken: 'acesso-1', expiraEmSegundos: 3600, refreshToken: 'renovacao-1', escopos: ESCOPO_GMAIL };

function montar(opcoes: { conta?: string | null; credencial?: boolean; token?: TokenSalvo | null; google?: Partial<ClienteGoogle> } = {}) {
  let salvo = opcoes.token ?? null;
  const arquivos: ArquivosGmail = {
    lerCredencial: () => Promise.resolve(opcoes.credencial === false ? null : CREDENCIAL),
    lerToken: () => Promise.resolve(salvo),
    salvarToken: vi.fn((token: TokenSalvo) => {
      salvo = token;
      return Promise.resolve();
    }),
    apagarToken: vi.fn(() => {
      salvo = null;
      return Promise.resolve();
    }),
  };
  // Separados do cliente para o expect não pegar um método solto.
  const chamadas = {
    trocarCodigo: vi.fn(() => Promise.resolve(TOKEN_NOVO)),
    renovar: vi.fn(() => Promise.resolve({ ...TOKEN_NOVO, accessToken: 'acesso-renovado', refreshToken: null })),
    revogar: vi.fn<(token: string) => Promise<boolean>>(() => Promise.resolve(true)),
  };
  const google: ClienteGoogle = {
    ...chamadas,
    contaDoToken: vi.fn(() => Promise.resolve(CONTA)),
    listarMensagens: vi.fn(() => Promise.resolve([])),
    lerMensagemBruta: vi.fn(() => Promise.resolve(Buffer.from(''))),
    ...opcoes.google,
  };
  let relogio = 1_000_000;
  const servico = criarServicoGmail({
    arquivos,
    google,
    redirectUri: 'http://127.0.0.1:5173/api/gmail/retorno',
    contaEsperada: opcoes.conta === undefined ? CONTA : opcoes.conta,
    agora: () => relogio,
  });
  const avancar = (ms: number) => (relogio += ms);
  const lerSalvo = () => salvo;
  return { servico, google: chamadas, avancar, lerSalvo };
}

async function estadoDoLogin(servico: ReturnType<typeof montar>['servico']): Promise<string> {
  const destino = await servico.iniciar();
  if (!('url' in destino)) throw new Error(`não iniciou: ${destino.falha}`);
  return new URL(destino.url).searchParams.get('state') ?? '';
}

describe('conectar o Gmail', () => {
  it('não vai ao Google sem GMAIL_CONTA ou sem a credencial', async () => {
    await expect(montar({ conta: null }).servico.iniciar()).resolves.toEqual({ falha: 'sem_conta' });
    await expect(montar({ credencial: false }).servico.iniciar()).resolves.toEqual({ falha: 'sem_credencial' });
  });

  it('guarda o token quando a conta e o escopo conferem', async () => {
    const { servico, lerSalvo } = montar();
    const state = await estadoDoLogin(servico);
    await expect(servico.concluir({ code: 'codigo-1', state })).resolves.toBe('conectado');
    expect(lerSalvo()).toEqual({ refreshToken: 'renovacao-1', conta: CONTA });
    await expect(servico.situacao()).resolves.toEqual({ credencial: true, contaConfigurada: true, conectado: true, conta: CONTA });
  });

  it('recusa retorno com estado desconhecido, repetido ou vencido', async () => {
    const { servico, avancar, google } = montar();
    await expect(servico.concluir({ code: 'codigo-1', state: 'inventado' })).resolves.toBe('pedido_invalido');
    await expect(servico.concluir({ code: 'codigo-1' })).resolves.toBe('pedido_invalido');

    const state = await estadoDoLogin(servico);
    await servico.concluir({ code: 'codigo-1', state });
    await expect(servico.concluir({ code: 'codigo-1', state })).resolves.toBe('pedido_invalido');

    const outro = await estadoDoLogin(servico);
    avancar(11 * 60 * 1000);
    await expect(servico.concluir({ code: 'codigo-2', state: outro })).resolves.toBe('pedido_invalido');
    expect(google.trocarCodigo).toHaveBeenCalledTimes(1);
  });

  it('quando você nega no Google, nada é trocado nem guardado', async () => {
    const { servico, google, lerSalvo } = montar();
    const state = await estadoDoLogin(servico);
    await expect(servico.concluir({ error: 'access_denied', state })).resolves.toBe('negado');
    expect(google.trocarCodigo).not.toHaveBeenCalled();
    expect(lerSalvo()).toBeNull();
  });

  it('com outra conta, revoga o token e não guarda nada', async () => {
    const { servico, google, lerSalvo } = montar({ google: { contaDoToken: () => Promise.resolve('outra@example.com') } });
    const state = await estadoDoLogin(servico);
    await expect(servico.concluir({ code: 'codigo-1', state })).resolves.toBe('conta_errada');
    expect(google.revogar).toHaveBeenCalledWith('renovacao-1');
    expect(lerSalvo()).toBeNull();
  });

  it('com escopo além da leitura, revoga o token e não guarda nada', async () => {
    const escopos = `${ESCOPO_GMAIL} https://www.googleapis.com/auth/gmail.send`;
    const { servico, google, lerSalvo } = montar({ google: { trocarCodigo: () => Promise.resolve({ ...TOKEN_NOVO, escopos }) } });
    const state = await estadoDoLogin(servico);
    await expect(servico.concluir({ code: 'codigo-1', state })).resolves.toBe('escopo_errado');
    expect(google.revogar).toHaveBeenCalled();
    expect(lerSalvo()).toBeNull();
  });
});

describe('token de acesso', () => {
  const token = { refreshToken: 'renovacao-1', conta: CONTA };

  it('renova quando precisa e reaproveita enquanto vale', async () => {
    const { servico, google, avancar } = montar({ token });
    await expect(servico.tokenDeAcesso()).resolves.toBe('acesso-renovado');
    await servico.tokenDeAcesso();
    expect(google.renovar).toHaveBeenCalledTimes(1);
    avancar(3600 * 1000);
    await servico.tokenDeAcesso();
    expect(google.renovar).toHaveBeenCalledTimes(2);
  });

  it('sem conexão, pede para conectar', async () => {
    await expect(montar().servico.tokenDeAcesso()).rejects.toMatchObject({ codigo: 'GMAIL_DESCONECTADO' });
  });

  it('se o Google recusar a renovação, apaga o token e pede para reconectar', async () => {
    const recusa = new ErroFonte('4xx', 'A fonte recusou a consulta (status 400).', undefined, 400);
    const { servico, lerSalvo } = montar({ token, google: { renovar: () => Promise.reject(recusa) } });
    await expect(servico.tokenDeAcesso()).rejects.toMatchObject({ codigo: 'GMAIL_RECONECTAR' });
    expect(lerSalvo()).toBeNull();
  });

  it('falha de rede não apaga o token', async () => {
    const { servico, lerSalvo } = montar({ token, google: { renovar: () => Promise.reject(new ErroFonte('rede', 'sem rede')) } });
    await expect(servico.tokenDeAcesso()).rejects.toMatchObject({ tipo: 'rede' });
    expect(lerSalvo()).toEqual(token);
  });
});

describe('desconectar', () => {
  it('revoga no Google e apaga o token; avisa se o Google não confirmou', async () => {
    const conectado = montar({ token: { refreshToken: 'renovacao-1', conta: CONTA } });
    await expect(conectado.servico.desconectar()).resolves.toEqual({ revogado: true });
    expect(conectado.google.revogar).toHaveBeenCalledWith('renovacao-1');
    expect(conectado.lerSalvo()).toBeNull();

    const semResposta = montar({ token: { refreshToken: 'renovacao-1', conta: CONTA }, google: { revogar: () => Promise.resolve(false) } });
    await expect(semResposta.servico.desconectar()).resolves.toEqual({ revogado: false });
    expect(semResposta.lerSalvo()).toBeNull();
  });
});

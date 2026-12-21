import { request, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { esquemaErro, esquemaSaude } from '@radar/contratos';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { criarApp, type Dependencias } from './app';
import { ErroApi } from './infra/erros';

const naoUsar = () => Promise.reject(new Error('não deveria ser chamado'));
const vagasFalsas: Dependencias['vagas'] = {
  adicionar: naoUsar,
  listar: naoUsar,
  detalhar: naoUsar,
  editar: naoUsar,
  pular: naoUsar,
  desfazerPulo: naoUsar,
};

let servidor: Server | undefined;

afterEach(async () => {
  vi.restoreAllMocks();
  await new Promise((pronto) => (servidor ? servidor.close(pronto) : pronto(undefined)));
  servidor = undefined;
});

// node:http em vez de fetch: o fetch não deixa trocar o cabeçalho Host.
async function chamar(
  caminho: string,
  cabecalhos: Record<string, string> = {},
  dependencias: Partial<Dependencias> = {},
  corpo?: string,
): Promise<{ status: number | undefined; corpo: unknown }> {
  const aberto = criarApp({
    verificarBanco: () => Promise.resolve(),
    vagas: vagasFalsas,
    coletas: { coletar: () => Promise.resolve([]), ultimas: () => Promise.resolve([]) },
    ...dependencias,
  }).listen(0, '127.0.0.1');
  servidor = aberto;
  await new Promise((pronto) => aberto.once('listening', pronto));
  const { port } = aberto.address() as AddressInfo;
  return new Promise((resolver, rejeitar) => {
    const method = corpo === undefined ? 'GET' : 'POST';
    request({ host: '127.0.0.1', port, path: caminho, method, headers: cabecalhos, agent: false }, (res) => {
      let texto = '';
      res.setEncoding('utf8');
      res.on('data', (parte: string) => (texto += parte));
      res.on('end', () => resolver({ status: res.statusCode, corpo: JSON.parse(texto) as unknown }));
    })
      .on('error', rejeitar)
      .end(corpo);
  });
}

describe('GET /saude', () => {
  it('responde 200 quando o banco responde', async () => {
    const { status, corpo } = await chamar('/saude');
    expect(status).toBe(200);
    expect(esquemaSaude.parse(corpo)).toEqual({ api: 'ok', banco: 'ok' });
  });

  it('responde 503 e registra o erro quando o banco está fora', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { status, corpo } = await chamar('/saude', {}, {
      verificarBanco: () => Promise.reject(new Error('sem conexão')),
    });
    expect(status).toBe(503);
    expect(esquemaSaude.parse(corpo).banco).toBe('fora');
    expect(log).toHaveBeenCalledOnce();
  });
});

describe('proteção de origem', () => {
  it('recusa Host que não é local (DNS rebinding)', async () => {
    const { status, corpo } = await chamar('/saude', { host: 'malicioso.example:3333' });
    expect(status).toBe(403);
    expect(esquemaErro.parse(corpo).erro.codigo).toBe('HOST_NAO_PERMITIDO');
  });

  it.each(['https://malicioso.example', 'http://localhost:5173.malicioso.example', 'null'])(
    'recusa a origem %s',
    async (origin) => {
      const { status, corpo } = await chamar('/saude', { origin });
      expect(status).toBe(403);
      expect(esquemaErro.parse(corpo).erro.codigo).toBe('ORIGEM_NAO_PERMITIDA');
    },
  );

  it('aceita o próprio site', async () => {
    expect((await chamar('/saude', { origin: 'http://localhost:5173' })).status).toBe(200);
  });
});

it('usa o formato único de erro em rota inexistente', async () => {
  const { status, corpo } = await chamar('/nada');
  expect(status).toBe(404);
  expect(esquemaErro.parse(corpo).erro.codigo).toBe('ROTA_NAO_ENCONTRADA');
});

describe('corpo das requisições', () => {
  const json = { 'content-type': 'application/json' };

  it('recusa formulário, que outro site conseguiria enviar', async () => {
    const tipo = { 'content-type': 'application/x-www-form-urlencoded' };
    const { status, corpo } = await chamar('/api/vagas', tipo, {}, 'url=https://exemplo.com');
    expect(status).toBe(415);
    expect(esquemaErro.parse(corpo).erro.codigo).toBe('TIPO_NAO_ACEITO');
  });

  it('explica JSON quebrado sem virar erro 500', async () => {
    const { status, corpo } = await chamar('/api/vagas', json, {}, '{');
    expect(status).toBe(400);
    expect(esquemaErro.parse(corpo).erro.codigo).toBe('JSON_INVALIDO');
  });

  it('recusa corpo grande demais', async () => {
    const { status } = await chamar('/api/vagas', json, {}, JSON.stringify({ descricao: 'a'.repeat(400_000) }));
    expect(status).toBe(413);
  });

  it('aponta cada campo inválido de uma vaga', async () => {
    const vaga = JSON.stringify({ url: 'javascript:alert(1)', titulo: ' ', descricao: 'ok' });
    const { status, corpo } = await chamar('/api/vagas', json, {}, vaga);
    expect(status).toBe(400);
    expect(Object.keys(esquemaErro.parse(corpo).erro.campos ?? {})).toEqual(['url', 'titulo']);
  });

  it('repassa o 409 de vaga repetida', async () => {
    const vagas = { ...vagasFalsas, adicionar: () => Promise.reject(new ErroApi(409, 'VAGA_REPETIDA', 'Já existe.')) };
    const vaga = JSON.stringify({ url: 'https://exemplo.com/1', titulo: 'Dev', descricao: 'ok' });
    expect((await chamar('/api/vagas', json, { vagas }, vaga)).status).toBe(409);
  });
});

describe('parâmetros das vagas', () => {
  it.each(['?notaMin=abc', '?notaMin=101', '?pagina=0', '?lista=outra', '?fonte=a&fonte=b', '/abc', '/99999999999'])(
    'recusa /api/vagas%s',
    async (resto) => expect((await chamar(`/api/vagas${resto}`)).status).toBe(400),
  );
});

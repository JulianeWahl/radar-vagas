import { request, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { esquemaErro, esquemaSaude } from '@radar/contratos';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { criarApp } from './app';
import type { VerificarBanco } from './modulos/saude/rota';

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
  verificarBanco: VerificarBanco = () => Promise.resolve(),
): Promise<{ status: number | undefined; corpo: unknown }> {
  const aberto = criarApp({ verificarBanco }).listen(0, '127.0.0.1');
  servidor = aberto;
  await new Promise((pronto) => aberto.once('listening', pronto));
  const { port } = aberto.address() as AddressInfo;
  return new Promise((resolver, rejeitar) => {
    request({ host: '127.0.0.1', port, path: caminho, headers: cabecalhos, agent: false }, (res) => {
      let texto = '';
      res.setEncoding('utf8');
      res.on('data', (parte: string) => (texto += parte));
      res.on('end', () => resolver({ status: res.statusCode, corpo: JSON.parse(texto) as unknown }));
    })
      .on('error', rejeitar)
      .end();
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
    const { status, corpo } = await chamar('/saude', {}, () => Promise.reject(new Error('sem conexão')));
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

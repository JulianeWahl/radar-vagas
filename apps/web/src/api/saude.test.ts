import { afterEach, expect, it, vi } from 'vitest';
import { buscarSaude } from './saude';

function responder(status: number, corpo: unknown) {
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(Response.json(corpo, { status }))));
}

afterEach(() => vi.unstubAllGlobals());

it('lê o estado do banco também na resposta 503', async () => {
  responder(503, { api: 'ok', banco: 'fora' });
  await expect(buscarSaude()).resolves.toEqual({ api: 'ok', banco: 'fora' });
});

it('falha quando a API devolve outro erro', async () => {
  responder(502, {});
  await expect(buscarSaude()).rejects.toThrow('502');
});

it('falha quando a resposta foge do contrato', async () => {
  responder(200, { api: 'ok', banco: 'talvez' });
  await expect(buscarSaude()).rejects.toThrow();
});

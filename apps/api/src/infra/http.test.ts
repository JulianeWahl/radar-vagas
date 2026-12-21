import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { buscarJson } from './http';

const esquema = z.object({ ok: z.boolean() });
const responder = (resposta: () => Promise<Response>) => vi.stubGlobal('fetch', vi.fn(resposta));

afterEach(() => vi.unstubAllGlobals());

describe('buscarJson', () => {
  it.each([
    ['4xx', () => new Response('', { status: 404 })],
    ['5xx', () => new Response('', { status: 503 })],
    ['limite', () => new Response('', { status: 429 })],
    ['limite', () => new Response('', { status: 403, headers: { 'x-ratelimit-remaining': '0' } })],
    ['4xx', () => new Response('', { status: 403, headers: { 'x-ratelimit-remaining': '10' } })],
    ['formato', () => new Response('<html>')],
    ['formato', () => Response.json({ ok: 'sim' })],
  ])('classifica o erro como %s', async (tipo, resposta) => {
    responder(() => Promise.resolve(resposta()));
    await expect(buscarJson('https://exemplo.com', esquema)).rejects.toMatchObject({ tipo });
  });

  it('separa falha de rede de demora', async () => {
    responder(() => Promise.reject(new TypeError('fetch failed')));
    await expect(buscarJson('https://exemplo.com', esquema)).rejects.toMatchObject({ tipo: 'rede' });
    responder(() => Promise.reject(new DOMException('', 'TimeoutError')));
    await expect(buscarJson('https://exemplo.com', esquema)).rejects.toMatchObject({ tipo: 'tempo' });
  });
});

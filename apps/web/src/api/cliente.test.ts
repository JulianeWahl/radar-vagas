import { afterEach, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { chamar } from './cliente';

const responder = (resposta: Response) => vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(resposta)));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('repassa a mensagem e os campos do erro da API', async () => {
  const erro = { codigo: 'X', mensagem: 'Confira os campos.', campos: { url: ['Link inválido.'] } };
  responder(Response.json({ erro }, { status: 400 }));
  await expect(chamar('POST', '/x', z.unknown())).rejects.toMatchObject({
    message: 'Confira os campos.',
    campos: { url: ['Link inválido.'] },
  });
});

it('explica quando a API está fora e o proxy devolve texto vazio', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  responder(new Response('', { status: 502 }));
  await expect(chamar('POST', '/x', z.unknown())).rejects.toThrow('A API não respondeu');
});

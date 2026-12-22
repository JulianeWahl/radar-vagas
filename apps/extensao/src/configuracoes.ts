import { z } from 'zod';

export const PORTA_PADRAO = 3333;
export const esquemaPorta = z.coerce
  .number('Use um número.')
  .int('Use um número inteiro.')
  .min(1024, 'Use uma porta entre 1024 e 65535.')
  .max(65535, 'Use uma porta entre 1024 e 65535.');

/** A porta da API, a mesma do PORTA_API no .env. */
export async function lerPorta(): Promise<number> {
  const { porta } = await chrome.storage.local.get('porta');
  return esquemaPorta.safeParse(porta).data ?? PORTA_PADRAO;
}

export async function gravarPorta(porta: number): Promise<void> {
  await chrome.storage.local.set({ porta });
}

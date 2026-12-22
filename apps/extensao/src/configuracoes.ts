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


/** Preencher também na Gupy. Ligado por padrão; desligado, a Gupy fica bloqueada como o LinkedIn. */
export async function lerGupyLigada(): Promise<boolean> {
  const { gupyLigada } = await chrome.storage.local.get('gupyLigada');
  return typeof gupyLigada === 'boolean' ? gupyLigada : true;
}

export async function gravarConfiguracoes(porta: number, gupyLigada: boolean): Promise<void> {
  await chrome.storage.local.set({ porta, gupyLigada });
}

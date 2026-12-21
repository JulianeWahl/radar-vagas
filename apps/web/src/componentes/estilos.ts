export const botaoPrincipal =
  'cursor-pointer rounded bg-destaque px-4 py-2 font-medium text-superficie aria-disabled:opacity-70';
export const botaoSecundario =
  'cursor-pointer rounded border border-destaque px-3 py-1.5 text-destaque aria-disabled:opacity-70';
export const entrada = 'block w-full rounded border border-contorno bg-superficie px-3 py-2';

export const mensagemDoErro = (erro: Error): string =>
  erro.name === 'ZodError' ? 'A API respondeu em um formato inesperado.' : erro.message;

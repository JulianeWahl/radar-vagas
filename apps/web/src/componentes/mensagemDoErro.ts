export const mensagemDoErro = (erro: Error): string =>
  erro.name === 'ZodError' ? 'A API respondeu em um formato inesperado.' : erro.message;

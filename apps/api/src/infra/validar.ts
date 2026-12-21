import type { z } from 'zod';
import { ErroApi } from './erros';

export function validar<T>(esquema: z.ZodType<T>, dado: unknown): T {
  const resultado = esquema.safeParse(dado);
  if (resultado.success) return resultado.data;

  const campos: Record<string, string[]> = {};
  for (const problema of resultado.error.issues) {
    const campo = problema.path.join('.') || 'corpo';
    (campos[campo] ??= []).push(problema.message);
  }
  throw new ErroApi(400, 'DADOS_INVALIDOS', 'Confira os campos indicados.', campos);
}

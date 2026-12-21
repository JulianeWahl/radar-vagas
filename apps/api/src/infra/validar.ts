import type { Request } from 'express';
import { z } from 'zod';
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

const esquemaId = z.object({ id: z.coerce.number().int().positive().max(2_147_483_647) });
export const lerId = (req: Request): number => validar(esquemaId, req.params).id;

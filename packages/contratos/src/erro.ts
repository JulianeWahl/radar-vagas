import { z } from 'zod';

export const esquemaErro = z.object({
  erro: z.object({
    codigo: z.string(),
    mensagem: z.string(),
    campos: z.record(z.string(), z.array(z.string())).optional(),
  }),
});

export type RespostaErro = z.infer<typeof esquemaErro>;

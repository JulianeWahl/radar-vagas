import { z } from 'zod';

export const esquemaSaude = z.object({
  api: z.literal('ok'),
  banco: z.enum(['ok', 'fora']),
});

export type Saude = z.infer<typeof esquemaSaude>;

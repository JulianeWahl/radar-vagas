import { z } from 'zod';

const texto = z.string().trim().min(1).max(100);

// A lista é editada à mão, então o erro precisa dizer qual campo está errado.
export const esquemaEmpresa = z.strictObject({
  cidade: texto,
  empresa: texto,
  ondePublica: texto,
  link: z.url({ protocol: /^https?$/, error: 'Use um link completo, começando com http:// ou https://.' }),
  observacao: z.string().trim().min(1).max(300).optional(),
});

export const esquemaEmpresas = z.array(esquemaEmpresa).max(500);

export type Empresa = z.infer<typeof esquemaEmpresa>;

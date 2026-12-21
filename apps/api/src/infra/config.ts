import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';

const esquemaConfig = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  PORTA_API: z.coerce.number().int().min(1).max(65535).default(3333),
  PORTA_SITE: z.coerce.number().int().min(1).max(65535).default(5173),
});

export type Config = { urlBanco: string; porta: number; portaSite: number };

export function lerConfig(ambiente: Record<string, string | undefined>): Config {
  const resultado = esquemaConfig.safeParse(ambiente);
  if (!resultado.success) {
    // Só os nomes: o valor de DATABASE_URL contém a senha.
    const nomes = [...new Set(resultado.error.issues.map((i) => i.path.join('.')))].join(', ');
    throw new Error(`Configuração ausente ou inválida no .env: ${nomes}. Compare com o .env.example.`);
  }
  return { urlBanco: resultado.data.DATABASE_URL, porta: resultado.data.PORTA_API, portaSite: resultado.data.PORTA_SITE };
}

export function carregarConfig(): Config {
  const arquivo = resolve(import.meta.dirname, '../../../../.env');
  if (existsSync(arquivo)) process.loadEnvFile(arquivo);
  return lerConfig(process.env);
}

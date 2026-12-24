import { z } from 'zod';

export const esquemaMotivo = z.object({ texto: z.string(), pontos: z.number().int() });

export const esquemaAvaliacao = z.object({
  /** Null quando a vaga foi descartada ou ainda não há perfil. */
  nota: z.number().int().min(0).max(100).nullable(),
  motivos: z.array(esquemaMotivo),
  /** Pontos de atenção que não mudam a nota. */
  avisos: z.array(z.string()),
  descarte: z.string().nullable(),
  /** Etiqueta da vaga afirmativa para um grupo que a usuária marcou no perfil. Não muda a nota. */
  afirmativaParaVoce: z.string().nullable(),
  /** Vaga de pleno em que dá para passar (até 2 anos, stack do foco, sem liderança): -5 em vez do desconto do pleno. */
  // O padrão cobre a fotografia da demonstração e pacotes de sincronização feitos antes da coluna existir.
  plenoPossivel: z.boolean().default(false),
});

export type Motivo = z.infer<typeof esquemaMotivo>;
export type Avaliacao = z.infer<typeof esquemaAvaliacao>;

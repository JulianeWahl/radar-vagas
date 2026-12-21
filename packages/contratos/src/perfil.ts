import { z } from 'zod';

export const esquemaNivelIdioma = z.enum(['basico', 'intermediario', 'avancado', 'fluente', 'nativo']);
export type NivelIdioma = z.infer<typeof esquemaNivelIdioma>;

export const esquemaPerfil = z.object({
  nome: z.string().trim().min(1),
  /** Anos completos. Null quando não informado: o sistema nunca estima. */
  anosExperiencia: z.number().int().min(0).max(60).nullable(),
  habilidades: z.array(
    z.object({
      nome: z.string().trim().min(1),
      sinonimos: z.array(z.string().trim().min(1)).default([]),
      principal: z.boolean().default(false),
    }),
  ),
  idiomas: z.array(z.object({ nome: z.string().trim().min(1), nivel: esquemaNivelIdioma })),
});

export type Perfil = z.infer<typeof esquemaPerfil>;

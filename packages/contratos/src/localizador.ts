import { z } from 'zod';
import { esquemaResumoCandidatura } from './candidaturas';

export const esquemaPedidoLocalizador = z.object({
  texto: z.string().trim().min(1, 'Cole a mensagem ou digite o nome da empresa.').max(20_000, 'Use até 20 mil caracteres.'),
});

export const esquemaResultadoLocalizador = z.object({
  /** "clara": uma se destaca. "duvida": a usuária escolhe. "nenhuma": nada parecido. */
  certeza: z.enum(['clara', 'duvida', 'nenhuma']),
  candidatas: z.array(z.object({ candidatura: esquemaResumoCandidatura, pontos: z.number().int(), motivos: z.array(z.string()) })),
  alertas: z.array(z.string()),
});
export type ResultadoLocalizador = z.infer<typeof esquemaResultadoLocalizador>;

import { z } from 'zod';

/** Resposta escrita no painel da extensão para uma pergunta que o radar não sabia responder. */
export const esquemaRespostaSalva = z.object({
  id: z.number().int(),
  pergunta: z.string(),
  texto: z.string(),
  atualizadaEm: z.iso.datetime(),
});
export type RespostaSalva = z.infer<typeof esquemaRespostaSalva>;

export const esquemaRespostasSalvas = z.object({ respostas: z.array(esquemaRespostaSalva) });

const texto = z.string().trim().min(1, 'Escreva a resposta.').max(5000, 'Use até 5 mil caracteres.');

export const esquemaNovaRespostaSalva = z.object({
  pergunta: z.string().trim().min(1, 'Falta a pergunta.').max(300, 'A pergunta passa de 300 caracteres.'),
  texto,
});
export type NovaRespostaSalva = z.infer<typeof esquemaNovaRespostaSalva>;

export const esquemaEdicaoRespostaSalva = z.object({ texto });

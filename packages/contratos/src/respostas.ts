import { z } from 'zod';
import { esquemaCurriculo } from './curriculos';
import { esquemaIdiomaTexto } from './perfil';

export const esquemaResposta = z.object({
  /** "apresentacao", "experiencia:React"... Não muda entre os idiomas. */
  pergunta: z.string(),
  titulo: z.string(),
  texto: z.string(),
  /** O que a usuária precisa preencher ou completar. */
  falta: z.string().nullable(),
  editada: z.boolean(),
});
export type Resposta = z.infer<typeof esquemaResposta>;

export const esquemaFiltroRespostas = z.object({ idioma: esquemaIdiomaTexto.optional() });

export const esquemaPreparacao = z.object({
  idioma: esquemaIdiomaTexto,
  idiomaDaVaga: esquemaIdiomaTexto,
  /** O mais recente no idioma das respostas. */
  curriculo: esquemaCurriculo.nullable(),
  respostas: z.array(esquemaResposta),
});
export type Preparacao = z.infer<typeof esquemaPreparacao>;

export const esquemaEdicaoResposta = z.object({
  idioma: esquemaIdiomaTexto,
  pergunta: z.string().min(1).max(200),
  /** Null volta ao texto gerado. */
  texto: z.string().max(5000, 'Use até 5 mil caracteres.').nullable(),
});
export type EdicaoResposta = z.infer<typeof esquemaEdicaoResposta>;

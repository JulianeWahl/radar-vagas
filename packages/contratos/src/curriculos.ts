import { z } from 'zod';
import { esquemaIdiomaTexto } from './perfil';

export const TAMANHO_MAXIMO_CURRICULO = 5 * 1024 * 1024;

export const esquemaEnvioCurriculo = z.object({
  nome: z.string().trim().min(1, 'O arquivo precisa ter um nome.').max(200, 'O nome do arquivo é longo demais.'),
  idioma: esquemaIdiomaTexto,
});
export type EnvioCurriculo = z.infer<typeof esquemaEnvioCurriculo>;

export const esquemaCurriculo = z.object({
  id: z.number().int(),
  nome: z.string(),
  idioma: esquemaIdiomaTexto,
  formato: z.enum(['pdf', 'docx']),
  hash: z.string(),
  tamanho: z.number().int(),
  enviadoEm: z.iso.datetime(),
});
export type Curriculo = z.infer<typeof esquemaCurriculo>;

export const esquemaCurriculos = z.object({ curriculos: z.array(esquemaCurriculo) });
export type Curriculos = z.infer<typeof esquemaCurriculos>;

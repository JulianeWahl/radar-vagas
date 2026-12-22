import { z } from 'zod';
import { esquemaAvaliacao } from './avaliacao';
import { esquemaModelo, esquemaNivel } from './vagas';

/** O tamanho máximo do print. Prints de tela ficam bem abaixo disso. */
export const TAMANHO_MAXIMO_IMAGEM = 10 * 1024 * 1024;

const linkHttp = z
  .url({ protocol: /^https?$/, error: 'Use um link que comece com http:// ou https://.' })
  .max(2000, 'O link é longo demais.');

export const esquemaTextoParaAnalisar = z.object({
  texto: z.string().trim().min(1, 'Cole o texto de uma vaga.').max(50_000, 'Use até 50 mil caracteres.'),
});
export type TextoParaAnalisar = z.infer<typeof esquemaTextoParaAnalisar>;

export const esquemaTextoLido = z.object({ texto: z.string() });
export type TextoLido = z.infer<typeof esquemaTextoLido>;

export const esquemaVagaAnalisada = z.object({
  titulo: z.string(),
  empresa: z.string().nullable(),
  local: z.string().nullable(),
  modelo: esquemaModelo.nullable(),
  niveis: z.array(esquemaNivel),
  link: z.string().nullable(),
  descricao: z.string(),
  /** Null quando ainda não há perfil. */
  avaliacao: esquemaAvaliacao.nullable(),
  /** A mesma vaga já no radar, pelo link ou pela empresa e título. */
  jaNoRadar: z.object({ id: z.number().int(), titulo: z.string(), situacao: z.string() }).nullable(),
});
export type VagaAnalisada = z.infer<typeof esquemaVagaAnalisada>;

export const esquemaAnalise = z.object({ vagas: z.array(esquemaVagaAnalisada) });
export type Analise = z.infer<typeof esquemaAnalise>;

/** O que vai para a fila. Você pode corrigir os campos antes de salvar. */
export const esquemaVagaParaSalvar = z.object({
  titulo: z.string().trim().min(1, 'Escreva o título da vaga.').max(200, 'Use até 200 caracteres.'),
  empresa: z.string().trim().max(200, 'Use até 200 caracteres.').nullable(),
  local: z.string().trim().max(200, 'Use até 200 caracteres.').nullable(),
  /** Opcional: sem link, a vaga aparece como "Sem link" e a repetida é achada pela empresa e título. */
  link: linkHttp.nullable(),
  descricao: z.string().trim().min(1, 'A descrição está vazia.').max(50_000, 'Use até 50 mil caracteres.'),
});
export type VagaParaSalvar = z.infer<typeof esquemaVagaParaSalvar>;

export const esquemaVagaSalvaPelaAnalise = z.object({
  vagaId: z.number().int(),
  /** Já estava no radar: ganhou só mais uma origem. */
  jaExistia: z.boolean(),
});
export type VagaSalvaPelaAnalise = z.infer<typeof esquemaVagaSalvaPelaAnalise>;

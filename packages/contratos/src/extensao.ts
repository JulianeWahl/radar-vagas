import { z } from 'zod';
import { esquemaIdiomaTexto } from './perfil';

/**
 * O ID da extensão "Preencher com o radar". É fixo porque o manifesto traz a chave pública dela,
 * e a API aceita pedidos só desta extensão, além do próprio site.
 */
export const ID_DA_EXTENSAO = 'dlmpaijghbbgppggfkffbpfljmmpfkem';

export const esquemaPreenchimento = z.object({
  candidaturaId: z.number().int(),
  /** Para conferir, no Enviei, se já houve envio para a mesma empresa. */
  vagaId: z.number().int(),
  cargo: z.string(),
  empresa: z.string().nullable(),
  idioma: esquemaIdiomaTexto,
  contato: z.object({
    nome: z.string(),
    email: z.string().nullable(),
    telefone: z.string().nullable(),
    cidade: z.string().nullable(),
    linkedin: z.string().nullable(),
    github: z.string().nullable(),
    portfolio: z.string().nullable(),
  }),
  /** O currículo escolhido ao autorizar. A extensão baixa o arquivo da API local para anexar. */
  curriculo: z.object({ id: z.number().int(), nome: z.string(), formato: z.enum(['pdf', 'docx']) }),
  /** As respostas como ficaram ao autorizar. Só as que têm texto. */
  respostas: z.array(z.object({ pergunta: z.string(), titulo: z.string(), texto: z.string() })),
  /** As respostas que você salvou pelo painel, para as perguntas que o radar não sabia responder. */
  respostasSalvas: z.array(z.object({ pergunta: z.string(), texto: z.string() })),
});
export type Preenchimento = z.infer<typeof esquemaPreenchimento>;

export const esquemaCandidaturaParaEscolher = z.object({
  id: z.number().int(),
  cargo: z.string(),
  empresa: z.string().nullable(),
  autorizadaEm: z.iso.datetime(),
});

export const esquemaBuscaDaExtensao = z.object({
  /** A candidatura em Falta enviar cujo link bate com a aba. Null quando nenhuma bate. */
  preenchimento: esquemaPreenchimento.nullable(),
  /** Todas em Falta enviar, para escolher quando o link não bate. */
  faltaEnviar: z.array(esquemaCandidaturaParaEscolher),
});
export type BuscaDaExtensao = z.infer<typeof esquemaBuscaDaExtensao>;

export const esquemaPedidoDaExtensao = z.object({
  url: z.url({ protocol: /^https?$/, error: 'Endereço da aba inválido.' }).max(2000),
  /** Escolhida no painel quando o link da aba não bate com nenhuma candidatura. */
  candidaturaId: z.number().int().positive().optional(),
});
export type PedidoDaExtensao = z.infer<typeof esquemaPedidoDaExtensao>;

import { z } from 'zod';
import { esquemaMotivo } from './avaliacao';
import { esquemaCurriculo } from './curriculos';
import { esquemaIdiomaTexto } from './perfil';
import { esquemaResposta } from './respostas';
import { esquemaModelo } from './vagas';

export const esquemaStatus = z.enum(['autorizada', 'enviada', 'respondeu', 'teste', 'entrevista', 'oferta', 'recusada']);
export type Status = z.infer<typeof esquemaStatus>;

/** Nestes status, sete dias sem novidade pedem uma cobrança. */
export const STATUS_QUE_ESPERAM_RETORNO: readonly Status[] = ['enviada', 'respondeu', 'teste', 'entrevista'];
export const DIAS_PARA_COBRAR = 7;

export const esquemaAutorizacao = z.object({
  idioma: esquemaIdiomaTexto,
  curriculoId: z.number({ error: 'Escolha o currículo que você vai enviar.' }).int().positive(),
});
export type Autorizacao = z.infer<typeof esquemaAutorizacao>;

/** O anúncio como estava ao autorizar. */
export const esquemaCopiaVaga = z.object({
  fonte: z.string(),
  url: z.string().nullable(),
  urlCandidatura: z.string().nullable(),
  titulo: z.string(),
  empresa: z.string().nullable(),
  local: z.string().nullable(),
  modelo: esquemaModelo.nullable(),
  pais: z.string().nullable(),
  salario: z.string().nullable(),
  descricao: z.string(),
  publicadaEm: z.iso.datetime().nullable(),
  nota: z.number().int().nullable(),
  motivos: z.array(esquemaMotivo),
});
export type CopiaVaga = z.infer<typeof esquemaCopiaVaga>;

/** As respostas como estavam ao autorizar, no idioma escolhido. */
export const esquemaCopiaRespostas = z.object({
  idioma: esquemaIdiomaTexto,
  respostas: z.array(esquemaResposta),
});
export type CopiaRespostas = z.infer<typeof esquemaCopiaRespostas>;

export const esquemaEvento = z.object({
  id: z.number().int(),
  tipo: z.enum(['mudanca_status', 'cobranca']),
  deStatus: esquemaStatus.nullable(),
  paraStatus: esquemaStatus.nullable(),
  observacao: z.string().nullable(),
  ocorridoEm: z.iso.datetime(),
});
export type Evento = z.infer<typeof esquemaEvento>;

export const esquemaResumoCandidatura = z.object({
  id: z.number().int(),
  vagaId: z.number().int(),
  empresa: z.string().nullable(),
  cargo: z.string(),
  status: esquemaStatus,
  autorizadaEm: z.iso.datetime(),
  enviadaEm: z.iso.datetime().nullable(),
  ultimoEventoEm: z.iso.datetime(),
  /** Dias do calendário desde o último evento. */
  diasSemNovidade: z.number().int(),
  cobrar: z.boolean(),
});
export type ResumoCandidatura = z.infer<typeof esquemaResumoCandidatura>;

/** Um campo do formulário da vaga, como estava ao clicar em Enviei no painel da extensão. */
export const esquemaCampoPreenchido = z.object({
  rotulo: z.string().trim().min(1).max(300),
  valor: z.string().max(5000),
});
export type CampoPreenchido = z.infer<typeof esquemaCampoPreenchido>;

export const esquemaEnvioPelaExtensao = z.object({ campos: z.array(esquemaCampoPreenchido).max(300) });
export type EnvioPelaExtensao = z.infer<typeof esquemaEnvioPelaExtensao>;

export const esquemaCandidatura = esquemaResumoCandidatura.extend({
  anotacoes: z.string(),
  curriculo: z.object({ id: z.number().int(), nome: z.string(), idioma: esquemaIdiomaTexto, formato: esquemaCurriculo.shape.formato }),
  vaga: esquemaCopiaVaga,
  respostas: esquemaCopiaRespostas,
  /** Cópia do formulário, quando o envio foi registrado pelo painel da extensão. */
  preenchimento: z.array(esquemaCampoPreenchido).nullable(),
  eventos: z.array(esquemaEvento),
});
export type Candidatura = z.infer<typeof esquemaCandidatura>;

export const esquemaFiltroCandidaturas = z.object({
  status: esquemaStatus.optional(),
  /** '1' mostra só as que precisam de cobrança. */
  cobrar: z
    .enum(['1'])
    .optional()
    .transform((v) => v === '1'),
  busca: z.string().trim().min(1).max(100).optional(),
});
export type FiltroCandidaturas = z.infer<typeof esquemaFiltroCandidaturas>;

export const esquemaListaCandidaturas = z.object({
  itens: z.array(esquemaResumoCandidatura),
  /** Sem filtros: quantas há em cada status. */
  totais: z.record(esquemaStatus, z.number().int()),
  /** Sem filtros: quantas precisam de cobrança. */
  paraCobrar: z.number().int(),
});
export type ListaCandidaturas = z.infer<typeof esquemaListaCandidaturas>;

const observacao = z.string().trim().max(1000, 'Use até mil caracteres.').optional();
// "2026-12-21". A API recusa datas no futuro.
const data = z.iso.date({ error: 'Informe uma data válida.' }).optional();

export const esquemaMudancaStatus = z.object({
  // "autorizada" só vem do botão Autorizar.
  status: esquemaStatus.exclude(['autorizada'], { error: 'Escolha o novo status.' }),
  observacao,
  data,
});
export type MudancaStatus = z.infer<typeof esquemaMudancaStatus>;

export const esquemaCobranca = z.object({ observacao, data });
export type Cobranca = z.infer<typeof esquemaCobranca>;

export const esquemaAnotacoes = z.object({
  anotacoes: z.string().max(10_000, 'Use até 10 mil caracteres.'),
});

/** "Já me candidatei": a candidatura foi feita direto no site, sem autorizar antes. */
export const esquemaCandidaturaDireta = z.object({
  curriculoId: z.number({ error: 'Escolha o currículo que você usou.' }).int().positive(),
});
export type CandidaturaDireta = z.infer<typeof esquemaCandidaturaDireta>;

/** Janela em que uma candidatura na mesma empresa gera aviso antes de confirmar. */
export const DIAS_MESMA_EMPRESA = 30;
/** Por quanto tempo "Já me candidatei" pode ser desfeito. */
export const MINUTOS_PARA_DESFAZER = 10;

export const esquemaCandidaturasRecentes = z.object({
  recentes: z.array(
    z.object({
      id: z.number().int(),
      cargo: z.string(),
      empresa: z.string().nullable(),
      status: esquemaStatus,
      autorizadaEm: z.iso.datetime(),
      enviadaEm: z.iso.datetime().nullable(),
    }),
  ),
});
export type CandidaturasRecentes = z.infer<typeof esquemaCandidaturasRecentes>;

/** Resposta de "Desfazer": não há o que devolver. */
export const esquemaDesfeito = z.object({});

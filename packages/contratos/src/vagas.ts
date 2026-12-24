import { z } from 'zod';
import { esquemaAvaliacao } from './avaliacao';
import { esquemaStatus } from './status';

export const esquemaNivel = z.enum(['estagio', 'trainee', 'junior', 'inicial', 'pleno', 'senior', 'especialista']);
export const esquemaModelo = z.enum(['remoto', 'hibrido', 'presencial']);
/** "encerrada": você marcou que a vaga fechou. A coleta nunca muda a situação. */
export const esquemaSituacao = z.enum(['nova', 'pulada', 'autorizada', 'encerrada']);

export type Nivel = z.infer<typeof esquemaNivel>;
export type Modelo = z.infer<typeof esquemaModelo>;

export const esquemaVaga = z.object({
  id: z.number().int(),
  fonte: z.string(),
  /** Null nas vagas analisadas à mão sem link. O detalhe deixa colar depois. */
  url: z.string().nullable(),
  /** O site em que a candidatura é feita, quando o anúncio informa. */
  urlCandidatura: z.string().nullable(),
  titulo: z.string(),
  empresa: z.string().nullable(),
  local: z.string().nullable(),
  modelo: esquemaModelo.nullable(),
  niveis: z.array(esquemaNivel),
  tags: z.array(z.string()),
  descricao: z.string(),
  /** A fonte só traz um resumo, então a nota é parcial. */
  resumida: z.boolean(),
  publicadaEm: z.iso.datetime().nullable(),
  criadaEm: z.iso.datetime(),
  /** Quando deixou de aparecer na fonte. */
  encerradaEm: z.iso.datetime().nullable(),
  situacao: esquemaSituacao,
  /** Existe quando a vaga foi autorizada. */
  candidaturaId: z.number().int().nullable(),
  candidaturaStatus: esquemaStatus.nullable(),
  motivoPulo: z.string().nullable(),
  salario: z.string().nullable(),
  pais: z.string().nullable(),
  /** Igual para vagas da mesma empresa. */
  grupo: z.string(),
  /** A vaga que entrou antes no radar e parece ser a mesma. */
  repetidaDe: z
    .object({ titulo: z.string(), fonte: z.string(), url: z.string().nullable(), situacao: esquemaSituacao })
    .nullable(),
  /** Outras fontes que anunciaram a mesma vaga, além de fonte e url. */
  origens: z.array(z.object({ fonte: z.string(), url: z.string().nullable() })),
  ...esquemaAvaliacao.shape,
});

export type Vaga = z.infer<typeof esquemaVaga>;

export const esquemaNovaVaga = z.object({
  url: z
    .string()
    .trim()
    .max(2000, 'O link é longo demais.')
    .pipe(z.url({ protocol: /^https?$/, error: 'Cole um link completo, começando com http:// ou https://.' })),
  titulo: z.string().trim().min(1, 'Informe o título da vaga.').max(300, 'Use até 300 caracteres.'),
  empresa: z.string().trim().max(200, 'Use até 200 caracteres.').optional(),
  descricao: z.string().trim().min(1, 'Cole a descrição da vaga.').max(50_000, 'Use até 50 mil caracteres.'),
});

export type NovaVaga = z.infer<typeof esquemaNovaVaga>;

export const esquemaEdicaoVaga = esquemaNovaVaga
  .partial()
  .refine((dados) => Object.values(dados).some((v) => v !== undefined), 'Envie pelo menos um campo para mudar.');

export type EdicaoVaga = z.infer<typeof esquemaEdicaoVaga>;

/** O link colado depois numa vaga que entrou sem link. */
export const esquemaLinkDaVaga = esquemaNovaVaga.pick({ url: true });
export type LinkDaVaga = z.infer<typeof esquemaLinkDaVaga>;

export const esquemaPulo = z.object({
  motivo: z.string().trim().min(1, 'Diga por que você pulou a vaga.').max(200, 'Use até 200 caracteres.'),
});

export const esquemaLista = z.enum(['fila', 'puladas', 'descartadas', 'encerradas']);
export type Lista = z.infer<typeof esquemaLista>;

/** A fila e o Top 10 mostram só as vagas desta idade, em dias, até a usuária pedir todas. */
export const IDADE_PADRAO = 30;

/** A coleta não grava vaga nova mais antiga que isso. Fica acima do padrão para o "Mostrar todas" ter o que mostrar. */
export const IDADE_MAXIMA_DA_COLETA = 90;

/** Valor do filtro de país para vagas em que ele não foi identificado. */
export const PAIS_NAO_INFORMADO = 'nao_informado';

export const esquemaFiltroVagas = z.object({
  lista: esquemaLista.default('fila'),
  notaMin: z.coerce.number().int().min(0).max(100).optional(),
  modelo: esquemaModelo.optional(),
  pais: z.string().min(1).max(60).optional(),
  fonte: z.string().min(1).max(60).optional(),
  /** Vagas marcadas com este nível ("Júnior/Pleno" aparece em júnior e em pleno). */
  nivel: esquemaNivel.optional(),
  /** "sim": só as vagas de pleno possível. */
  plenoPossivel: z.enum(['sim']).optional(),
  /** Publicadas nos últimos N dias. Sem data de publicação, vale a entrada no radar. Null mostra todas. */
  dias: z
    .enum(['7', '15', '30', '90', 'todas'])
    .default('30')
    .transform((dias) => (dias === 'todas' ? null : Number(dias))),
  /** Mostra todas as vagas de um grupo, sem agrupar nem paginar. */
  grupo: z.string().min(1).max(250).optional(),
  pagina: z.coerce.number().int().min(1).max(10_000).default(1),
});

export type FiltroVagas = z.infer<typeof esquemaFiltroVagas>;

export const esquemaVagaResumo = esquemaVaga.omit({ descricao: true }).extend({
  /** Outras vagas do mesmo grupo que passam nos filtros. */
  maisNoGrupo: z.number().int(),
});
export type VagaResumo = z.infer<typeof esquemaVagaResumo>;

export const esquemaListaVagas = z.object({
  itens: z.array(esquemaVagaResumo),
  /** Quantas passam nos filtros. */
  total: z.number().int(),
  /** Quantas passariam nos outros filtros, mas são mais antigas que o filtro de data. */
  antigas: z.number().int(),
  pagina: z.number().int(),
  paginas: z.number().int(),
  /** Quantas há em cada lista, só com o filtro de data. */
  totais: z.object({
    fila: z.number().int(),
    puladas: z.number().int(),
    descartadas: z.number().int(),
    encerradas: z.number().int(),
  }),
  /** Valores que existem no banco, para montar os filtros. */
  opcoes: z.object({ fontes: z.array(z.string()), paises: z.array(z.string()) }),
});

export type ListaVagas = z.infer<typeof esquemaListaVagas>;

export const esquemaTop = z.object({
  dia: z.iso.date(),
  notaMinima: z.number().int(),
  vagas: z.array(esquemaVagaResumo),
});
export type Top = z.infer<typeof esquemaTop>;

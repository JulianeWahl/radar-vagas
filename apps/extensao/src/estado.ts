import { esquemaCandidaturaParaEscolher } from '@radar/contratos';
import { z } from 'zod';

const esquemaCampo = z.object({
  rotulo: z.string(),
  /** Por que ficou sem resposta, quando não é só falta de dado. */
  motivo: z.string().nullable(),
  /** Pergunta de texto sem resposta: o painel oferece "Salvar no meu perfil". */
  podeSalvar: z.boolean(),
});
export type CampoDoResultado = z.infer<typeof esquemaCampo>;

export const esquemaResultado = z.object({
  preenchidos: z.array(esquemaCampo),
  faltando: z.array(esquemaCampo),
  /** Campos que já tinham texto seu e ficaram como estavam. */
  jaEscritos: z.number().int(),
});
export type ResultadoDoPreenchimento = z.infer<typeof esquemaResultado>;

const esquemaFaltaEnviar = z.array(esquemaCandidaturaParaEscolher);

/** O que o painel de uma aba mostra. O service worker grava, e o painel só lê. */
export const esquemaEstado = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('carregando') }),
  z.object({ tipo: z.literal('aviso'), mensagem: z.string() }),
  z.object({ tipo: z.literal('erro'), mensagem: z.string() }),
  z.object({ tipo: z.literal('escolher'), faltaEnviar: esquemaFaltaEnviar }),
  z.object({
    tipo: z.literal('pronto'),
    candidatura: z.object({ id: z.number().int(), cargo: z.string(), empresa: z.string().nullable() }),
    resultado: esquemaResultado,
    faltaEnviar: esquemaFaltaEnviar,
  }),
]);
export type Estado = z.infer<typeof esquemaEstado>;

export const chaveDaAba = (aba: number) => `aba:${aba}`;

/** Pedido do painel ao service worker. */
export const esquemaMensagem = z.object({
  tipo: z.literal('preencher'),
  aba: z.number().int(),
  candidaturaId: z.number().int().positive().optional(),
});
export type Mensagem = z.infer<typeof esquemaMensagem>;

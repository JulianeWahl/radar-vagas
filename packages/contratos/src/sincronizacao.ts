import { z } from 'zod';

/** A senha do pacote nunca é guardada: sem ela, o pacote não abre. */
export const SENHA_MINIMA = 12;
export const esquemaSenhaDoPacote = z
  .string()
  .min(SENHA_MINIMA, `Use uma senha com pelo menos ${SENHA_MINIMA} caracteres.`)
  .max(200, 'Use uma senha com até 200 caracteres.');

export const esquemaMarcoDeSincronizacao = z.object({
  em: z.iso.datetime(),
  arquivo: z.string(),
});
export type MarcoDeSincronizacao = z.infer<typeof esquemaMarcoDeSincronizacao>;

export const esquemaPacoteNaPasta = z.object({ arquivo: z.string(), modificadoEm: z.iso.datetime() });
export type PacoteNaPasta = z.infer<typeof esquemaPacoteNaPasta>;

export const esquemaEstadoSincronizacao = z.object({
  /** A pasta de PASTA_SINCRONIZACAO, ou null quando não foi configurada. */
  pasta: z.string().nullable(),
  ultimaExportacao: esquemaMarcoDeSincronizacao.nullable(),
  ultimaImportacao: esquemaMarcoDeSincronizacao.nullable(),
  /** Os seus dados mudaram desde a última exportação ou importação deste computador. */
  mudancasNaoExportadas: z.boolean(),
  /** Mudanças não exportadas e mais de 1 dia desde a última sincronização: o aviso no topo. */
  avisar: z.boolean(),
  /** O pacote mais novo da pasta, para importar com um clique. */
  pacoteMaisRecente: esquemaPacoteNaPasta.nullable(),
});
export type EstadoSincronizacao = z.infer<typeof esquemaEstadoSincronizacao>;

export const esquemaPedidoDeExportacao = z.object({
  senha: esquemaSenhaDoPacote,
  /** true grava na pasta de PASTA_SINCRONIZACAO; false devolve o pacote para o navegador baixar. */
  salvarNaPasta: z.boolean(),
});
export type PedidoDeExportacao = z.infer<typeof esquemaPedidoDeExportacao>;

export const esquemaResultadoDeExportacao = z.object({
  arquivo: z.string(),
  /** Onde o pacote foi gravado, quando foi para a pasta. */
  caminho: z.string().nullable(),
  /** O pacote em base64, quando é para baixar. */
  conteudo: z.string().nullable(),
  estado: esquemaEstadoSincronizacao,
});
export type ResultadoDeExportacao = z.infer<typeof esquemaResultadoDeExportacao>;

// Até 60 MB de pacote, em base64.
const LIMITE_BASE64 = 80_000_000;

export const esquemaPedidoDeImportacao = z.object({
  senha: z.string().min(1, 'Digite a senha do pacote.').max(200),
  /** Descarta as mudanças deste computador. O backup é feito do mesmo jeito. */
  substituir: z.boolean(),
  origem: z.discriminatedUnion('tipo', [
    z.object({ tipo: z.literal('pasta') }),
    z.object({
      tipo: z.literal('arquivo'),
      nome: z.string().min(1).max(255),
      conteudo: z.base64().max(LIMITE_BASE64, 'O pacote é grande demais.'),
    }),
  ]),
});
export type PedidoDeImportacao = z.infer<typeof esquemaPedidoDeImportacao>;

export const esquemaResultadoDeImportacao = z.object({
  arquivo: z.string(),
  exportadoEm: z.iso.datetime(),
  /** O backup do banco de antes, em dados/backups. Null quando nada mudou. */
  backup: z.string().nullable(),
  /** Os seus dados já eram iguais aos do pacote: nada foi trocado. */
  jaEstavaIgual: z.boolean(),
  estado: esquemaEstadoSincronizacao,
});
export type ResultadoDeImportacao = z.infer<typeof esquemaResultadoDeImportacao>;

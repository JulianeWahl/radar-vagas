import { gunzipSync, gzipSync } from 'node:zlib';
import { z } from 'zod';
import { abrir, selar } from './cripto';

// O que vai dentro do pacote, depois de aberto. Os arquivos vêm de uma lista fechada:
// currículos que o banco usa e a lista de empresas acompanhadas. Nada mais de dados/ entra nem sai,
// nem a sessão do Telegram, nem o token do Gmail, nem o .env.

export const FORMATO = 1;

export const ARQUIVO_EMPRESAS = 'empresas-acompanhadas.json';
const CURRICULO = /^curriculos\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|docx)$/;

/** Os únicos caminhos, relativos a dados/, que o pacote pode levar ou trazer. */
export const caminhoPermitido = (caminho: string): boolean => caminho === ARQUIVO_EMPRESAS || CURRICULO.test(caminho);

const esquemaArquivo = z.object({
  caminho: z.string().refine(caminhoPermitido, 'O pacote tem um arquivo fora da lista permitida.'),
  conteudo: z.base64(),
});
export type ArquivoDoPacote = { caminho: string; conteudo: Buffer };

export const esquemaConteudo = z.object({
  formato: z.literal(FORMATO),
  exportadoEm: z.iso.datetime(),
  migracoes: z.array(z.string()),
  impressao: z.string().regex(/^[0-9a-f]{64}$/),
  tabelas: z.record(z.string(), z.array(z.record(z.string(), z.unknown()))),
  arquivos: z.array(esquemaArquivo),
});

export type ConteudoDoPacote = Omit<z.infer<typeof esquemaConteudo>, 'arquivos'> & { arquivos: ArquivoDoPacote[] };

export class PacoteCorrompido extends Error {}

const LIMITE_ABERTO = 500 * 1024 * 1024;

export function empacotar(conteudo: ConteudoDoPacote, senha: string): Promise<Buffer> {
  const json = JSON.stringify({
    ...conteudo,
    arquivos: conteudo.arquivos.map(({ caminho, conteudo: bytes }) => ({ caminho, conteudo: bytes.toString('base64') })),
  });
  return selar(gzipSync(Buffer.from(json, 'utf8')), senha);
}

export async function desempacotar(pacote: Buffer, senha: string): Promise<ConteudoDoPacote> {
  const aberto = await abrir(pacote, senha);
  let json: unknown;
  try {
    json = JSON.parse(gunzipSync(aberto, { maxOutputLength: LIMITE_ABERTO }).toString('utf8'));
  } catch (erro) {
    throw new PacoteCorrompido('O pacote abriu, mas o conteúdo está corrompido.', { cause: erro });
  }
  const resultado = esquemaConteudo.safeParse(json);
  if (!resultado.success) {
    const problema = resultado.error.issues[0]?.message ?? 'formato desconhecido';
    throw new PacoteCorrompido(`O pacote não tem o formato esperado: ${problema}`);
  }
  const { data } = resultado;
  // Um currículo só entra se o banco do pacote o usa.
  const usados = new Set((data.tabelas.Curriculo ?? []).map((linha) => `curriculos/${String(linha.arquivo)}`));
  const sobrando = data.arquivos.find((a) => a.caminho !== ARQUIVO_EMPRESAS && !usados.has(a.caminho));
  if (sobrando) throw new PacoteCorrompido('O pacote tem um currículo que o banco dele não usa.');
  return { ...data, arquivos: data.arquivos.map((a) => ({ caminho: a.caminho, conteudo: Buffer.from(a.conteudo, 'base64') })) };
}

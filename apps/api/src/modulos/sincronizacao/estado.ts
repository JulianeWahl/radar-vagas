import { readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { z } from 'zod';

// Fica em dados/sincronizacao.json, um por computador, e nunca vai no pacote.
// base: a impressão dos seus dados na última exportação ou importação. Diferente dela, há mudanças não exportadas.

const esquemaMarco = z.object({ em: z.iso.datetime(), arquivo: z.string() });
const esquemaEstado = z.object({
  ultimaExportacao: esquemaMarco.nullable().default(null),
  ultimaImportacao: esquemaMarco.nullable().default(null),
  base: z.object({ impressao: z.string(), em: z.iso.datetime() }).nullable().default(null),
});
export type EstadoLocal = z.infer<typeof esquemaEstado>;

const ARQUIVO = 'sincronizacao.json';
const VAZIO: EstadoLocal = { ultimaExportacao: null, ultimaImportacao: null, base: null };

export type ArquivoDeEstado = { ler(): Promise<EstadoLocal>; gravar(estado: EstadoLocal): Promise<void> };

export function criarArquivoDeEstado(pastaDados: string): ArquivoDeEstado {
  const caminho = join(pastaDados, ARQUIVO);
  return {
    async ler() {
      let texto: string;
      try {
        texto = await readFile(caminho, 'utf8');
      } catch (erro) {
        if (erro instanceof Error && 'code' in erro && erro.code === 'ENOENT') return VAZIO;
        throw erro;
      }
      let json: unknown;
      try {
        json = JSON.parse(texto);
      } catch (erro) {
        throw new Error(`dados/${ARQUIVO} não é um JSON válido. Apague o arquivo para recomeçar.`, { cause: erro });
      }
      const resultado = esquemaEstado.safeParse(json);
      if (!resultado.success) throw new Error(`dados/${ARQUIVO} está num formato desconhecido. Apague o arquivo para recomeçar.`);
      return resultado.data;
    },
    async gravar(estado) {
      // Grava ao lado e troca: o arquivo nunca fica pela metade.
      const temporario = `${caminho}.tmp`;
      await writeFile(temporario, `${JSON.stringify(estado, null, 2)}\n`);
      await rename(temporario, caminho);
    },
  };
}

import { copyFile, mkdir, stat } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { createWorker, OEM, type Worker } from 'tesseract.js';
import { ErroApi } from '../../infra/erros';

/*
 * Lê o texto de um print, no seu computador, com o Tesseract em português e inglês.
 * Os dados dos idiomas vêm dos pacotes instalados, copiados para uma pasta local (o Tesseract lê os dois de uma pasta só).
 * Com o caminho local, ele não tem de onde baixar nada. A imagem fica só na memória e não é guardada.
 */

export type LerImagem = (imagem: Buffer) => Promise<string>;

const IDIOMAS = ['por', 'eng'] as const;
const TEMPO_MAXIMO = 60_000;
// O Tesseract ocupa uns 100 MB de memória: fecha depois de um tempo sem uso.
const FECHAR_DEPOIS = 5 * 60_000;

const exigir = createRequire(import.meta.url);
const arquivoDoIdioma = (codigo: string) =>
  join(dirname(exigir.resolve(`@tesseract.js-data/${codigo}/package.json`)), '4.0.0_best_int', `${codigo}.traineddata.gz`);

/** PNG, JPEG, WebP ou BMP, pelos primeiros bytes. O tipo que o navegador informa não basta. */
export function formatoDaImagem(imagem: Buffer): 'png' | 'jpeg' | 'webp' | 'bmp' | null {
  if (imagem.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (imagem[0] === 0xff && imagem[1] === 0xd8 && imagem[2] === 0xff) return 'jpeg';
  if (imagem.toString('latin1', 0, 4) === 'RIFF' && imagem.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  if (imagem.toString('latin1', 0, 2) === 'BM') return 'bmp';
  return null;
}

export function criarLeitorDeImagem(pastaDosIdiomas: string): LerImagem {
  let aberto: Promise<Worker> | null = null;
  let temporizador: NodeJS.Timeout | undefined;

  async function abrir(): Promise<Worker> {
    await mkdir(pastaDosIdiomas, { recursive: true });
    for (const codigo of IDIOMAS) {
      const origem = arquivoDoIdioma(codigo);
      const destino = join(pastaDosIdiomas, `${codigo}.traineddata.gz`);
      const copiado = await stat(destino).catch(() => null);
      if (copiado?.size !== (await stat(origem)).size) await copyFile(origem, destino);
    }
    return createWorker([...IDIOMAS], OEM.LSTM_ONLY, { langPath: pastaDosIdiomas, gzip: true, cacheMethod: 'none' });
  }

  async function fechar(): Promise<void> {
    const atual = aberto;
    aberto = null;
    if (atual) await (await atual).terminate();
  }

  return async (imagem) => {
    if (formatoDaImagem(imagem) === null) {
      throw new ErroApi(415, 'IMAGEM_NAO_ACEITA', 'Use uma imagem PNG, JPEG, WebP ou BMP.');
    }
    clearTimeout(temporizador);
    aberto ??= abrir();
    let expirou: NodeJS.Timeout | undefined;
    try {
      const leitor = await aberto;
      const tempo = new Promise<never>((_, rejeitar) => {
        expirou = setTimeout(() => rejeitar(new ErroApi(504, 'OCR_DEMOROU', 'A leitura da imagem demorou demais. Tente um print menor.')), TEMPO_MAXIMO);
      });
      const { data } = await Promise.race([leitor.recognize(imagem), tempo]);
      return data.text.trim();
    } catch (erro) {
      // Um Tesseract travado ou quebrado não serve para a próxima imagem.
      await fechar().catch((falha: unknown) => console.warn('OCR: não fechou o Tesseract.', falha instanceof Error ? falha.message : falha));
      if (erro instanceof ErroApi) throw erro;
      console.error('OCR:', erro instanceof Error ? erro.message : erro);
      throw new ErroApi(422, 'IMAGEM_ILEGIVEL', 'Não consegui ler esta imagem. Confira se o arquivo abre e tente outro print.');
    } finally {
      clearTimeout(expirou);
      temporizador = setTimeout(() => void fechar(), FECHAR_DEPOIS);
      temporizador.unref();
    }
  };
}

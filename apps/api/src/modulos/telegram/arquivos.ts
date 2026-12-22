import { existsSync } from 'node:fs';
import { chmod, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { z } from 'zod';
import { ErroApi } from '../../infra/erros';

export type ChavesTelegram = { apiId: number; apiHash: string };

export type ArquivosTelegram = {
  readonly caminhoDaSessao: string;
  lerChaves(): Promise<ChavesTelegram | null>;
  salvarChaves(chaves: ChavesTelegram): Promise<void>;
  temSessao(): boolean;
  apagarSessao(): Promise<void>;
};

export const esquemaChaves = z.object({
  apiId: z.coerce.number().int().positive().max(2_147_483_647),
  apiHash: z.string().regex(/^[0-9a-f]{32}$/i),
});

const CHAVES = 'chaves.json';
const SESSAO = 'sessao.sqlite';

// Tudo em dados/telegram, fora do Git. As mensagens de erro nunca citam o conteúdo: são segredos.
export function criarArquivosTelegram(pasta: string): ArquivosTelegram {
  const caminhoDaSessao = join(pasta, SESSAO);
  return {
    caminhoDaSessao,

    async lerChaves() {
      let texto: string;
      try {
        texto = await readFile(join(pasta, CHAVES), 'utf8');
      } catch (erro) {
        if (erro instanceof Error && 'code' in erro && erro.code === 'ENOENT') return null;
        throw new ErroApi(500, 'TELEGRAM_ARQUIVO_ILEGIVEL', `Não foi possível ler dados/telegram/${CHAVES}.`);
      }
      let json: unknown;
      try {
        json = JSON.parse(texto);
      } catch {
        throw new ErroApi(500, 'TELEGRAM_ARQUIVO_INVALIDO', `O arquivo dados/telegram/${CHAVES} não é um JSON válido. Rode npm run telegram:entrar de novo.`);
      }
      const lido = esquemaChaves.safeParse(json);
      if (!lido.success) {
        throw new ErroApi(500, 'TELEGRAM_ARQUIVO_INVALIDO', `O arquivo dados/telegram/${CHAVES} está incompleto. Rode npm run telegram:entrar de novo.`);
      }
      return lido.data;
    },

    async salvarChaves(chaves) {
      await mkdir(pasta, { recursive: true });
      const arquivo = join(pasta, CHAVES);
      await writeFile(arquivo, `${JSON.stringify(chaves, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 });
      await chmod(arquivo, 0o600);
    },

    temSessao: () => existsSync(caminhoDaSessao),

    async apagarSessao() {
      // O SQLite pode deixar arquivos de apoio ao lado da sessão.
      await Promise.all(['', '-wal', '-shm', '-journal'].map((fim) => rm(`${caminhoDaSessao}${fim}`, { force: true })));
    },
  };
}

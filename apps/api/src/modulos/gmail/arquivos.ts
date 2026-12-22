import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { z } from 'zod';
import { ErroApi } from '../../infra/erros';

export type Credencial = { clientId: string; clientSecret: string };
export type TokenSalvo = { refreshToken: string; conta: string };

export type ArquivosGmail = {
  lerCredencial(): Promise<Credencial | null>;
  lerToken(): Promise<TokenSalvo | null>;
  salvarToken(token: TokenSalvo): Promise<void>;
  apagarToken(): Promise<void>;
};

const esquemaCredencial = z.object({
  installed: z.object({ client_id: z.string().min(1), client_secret: z.string().min(1) }),
});
const esquemaToken = z.object({ refreshToken: z.string().min(1), conta: z.email() });

const CREDENCIAL = 'gmail-credencial.json';
const TOKEN = 'gmail-token.json';

// As mensagens nunca citam o conteúdo dos arquivos: eles guardam segredos.
export function criarArquivosGmail(pasta: string): ArquivosGmail {
  async function lerJson(nome: string): Promise<unknown> {
    let texto: string;
    try {
      texto = await readFile(join(pasta, nome), 'utf8');
    } catch (erro) {
      if (erro instanceof Error && 'code' in erro && erro.code === 'ENOENT') return null;
      throw new ErroApi(500, 'GMAIL_ARQUIVO_ILEGIVEL', `Não foi possível ler dados/${nome}.`);
    }
    try {
      return JSON.parse(texto);
    } catch {
      throw new ErroApi(500, 'GMAIL_ARQUIVO_INVALIDO', `O arquivo dados/${nome} não é um JSON válido.`);
    }
  }

  return {
    async lerCredencial() {
      const conteudo = await lerJson(CREDENCIAL);
      if (conteudo === null) return null;
      const lido = esquemaCredencial.safeParse(conteudo);
      if (!lido.success) {
        const ehWeb = typeof conteudo === 'object' && 'web' in conteudo;
        throw new ErroApi(
          500,
          'GMAIL_CREDENCIAL_INVALIDA',
          ehWeb
            ? `O arquivo dados/${CREDENCIAL} é de um cliente "Aplicativo da Web". Crie um cliente "App para computador" e baixe de novo.`
            : `O arquivo dados/${CREDENCIAL} não parece a credencial baixada do Google Cloud. Baixe de novo.`,
        );
      }
      return { clientId: lido.data.installed.client_id, clientSecret: lido.data.installed.client_secret };
    },

    async lerToken() {
      const conteudo = await lerJson(TOKEN);
      if (conteudo === null) return null;
      const lido = esquemaToken.safeParse(conteudo);
      // Um token estragado não tem conserto: o jeito é conectar de novo.
      return lido.success ? lido.data : null;
    },

    async salvarToken(token) {
      await mkdir(pasta, { recursive: true });
      await writeFile(join(pasta, TOKEN), `${JSON.stringify(token, null, 2)}\n`, { mode: 0o600 });
    },

    async apagarToken() {
      await rm(join(pasta, TOKEN), { force: true });
    },
  };
}

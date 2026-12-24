import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';

const esquemaConfig = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  PORTA_API: z.coerce.number().int().min(1).max(65535).default(3333),
  PORTA_SITE: z.coerce.number().int().min(1).max(65535).default(5173),
  // Vazio no .env vale como não informado.
  GMAIL_CONTA: z.preprocess((valor) => (valor === '' ? undefined : valor), z.email().optional()),
  // Só "nao" desliga. Vazio ou ausente vale como ligada.
  COLETA_AUTOMATICA: z.preprocess((valor) => (valor === '' ? undefined : valor), z.enum(['sim', 'nao']).default('sim')),
  // Minutos entre as coletas automáticas: e-mails, Telegram e Discord; e os sites (GitHub, ProgramaThor, Greenhouse).
  COLETA_MENSAGENS_MINUTOS: z.preprocess(
    (valor) => (valor === '' ? undefined : valor),
    z.coerce.number().int().min(5).max(1440).default(30),
  ),
  COLETA_SITES_MINUTOS: z.preprocess((valor) => (valor === '' ? undefined : valor), z.coerce.number().int().min(15).max(1440).default(180)),
  // Nomes separados por ponto e vírgula.
  TELEGRAM_GRUPOS_INICIAIS: z.string().max(2000).optional(),
  // O leitor do Discord (fase 17) é opcional: só "sim" liga. Vazio ou ausente vale como desligado.
  DISCORD_LIGADO: z.preprocess((valor) => (valor === '' ? undefined : valor), z.enum(['sim', 'nao']).default('nao')),
  // O token do bot do Discord e o id do canal que ele lê. Vazio vale como não informado.
  DISCORD_TOKEN: z.preprocess(
    (valor) => (valor === '' ? undefined : valor),
    z
      .string()
      .regex(/^[\w.-]{50,100}$/)
      .optional(),
  ),
  // Um ou mais ids de canal, separados por vírgula.
  DISCORD_CANAL: z.preprocess((valor) => (valor === '' ? undefined : valor), z.string().max(1000).optional()),
  // Outra pasta de dados, para a demonstração e os testes não tocarem nos seus arquivos de verdade.
  PASTA_DADOS: z.preprocess((valor) => (valor === '' ? undefined : valor), z.string().optional()),
  // Outra lista curada de empresas: a demonstração usa empresas fictícias (apps/api/demo/empresas.json).
  EMPRESAS_CURADAS: z.preprocess((valor) => (valor === '' ? undefined : valor), z.string().optional()),
  // A pasta dos pacotes da sincronização entre computadores, como uma pasta do Google Drive.
  PASTA_SINCRONIZACAO: z.preprocess((valor) => (valor === '' ? undefined : valor), z.string().optional()),
});

const RAIZ = resolve(import.meta.dirname, '../../../..');

export type Config = {
  urlBanco: string;
  porta: number;
  portaSite: number;
  /** A única conta que o leitor de e-mail aceita. */
  contaGmail: string | null;
  /** Busca vagas sozinha, nos intervalos abaixo. */
  coletaAutomatica: boolean;
  /** Minutos entre as leituras automáticas de e-mails, Telegram e Discord. */
  minutosMensagens: number;
  /** Minutos entre as coletas automáticas dos sites (GitHub, ProgramaThor, Greenhouse). */
  minutosSites: number;
  /** Grupos do Telegram já escolhidos na primeira vez que a lista é buscada. */
  gruposIniciaisTelegram: string[];
  /** Desligado por padrão: o radar não lê o Discord nem mostra o cartão dele. */
  discordLigado: boolean;
  /** O bot do Discord e o canal que ele lê. Null se está desligado ou falta um dos dois. O token nunca vai para a tela nem para o log. */
  discord: { token: string; canais: string[]; ignorados: number } | null;
  /** Currículos, tokens do Gmail, sessão do Telegram: tudo fora do Git. Padrão: dados/ na raiz do projeto. */
  pastaDados: string;
  /** A lista curada de empresas. Padrão: empresas.json na raiz do projeto. */
  arquivoEmpresas: string;
  /** Onde exportar e procurar os pacotes de sincronização. Null quando não foi configurada. */
  pastaSincronizacao: string | null;
};

export function lerConfig(ambiente: Record<string, string | undefined>): Config {
  const resultado = esquemaConfig.safeParse(ambiente);
  if (!resultado.success) {
    // Só os nomes: o valor de DATABASE_URL contém a senha.
    const nomes = [...new Set(resultado.error.issues.map((i) => i.path.join('.')))].join(', ');
    throw new Error(`Configuração ausente ou inválida no .env: ${nomes}. Compare com o .env.example.`);
  }
  const {
    DATABASE_URL,
    PORTA_API,
    PORTA_SITE,
    GMAIL_CONTA,
    COLETA_AUTOMATICA,
    COLETA_MENSAGENS_MINUTOS,
    COLETA_SITES_MINUTOS,
    TELEGRAM_GRUPOS_INICIAIS,
    DISCORD_LIGADO,
    DISCORD_TOKEN,
    DISCORD_CANAL,
    PASTA_DADOS,
    EMPRESAS_CURADAS,
    PASTA_SINCRONIZACAO,
  } = resultado.data;
  return {
    urlBanco: DATABASE_URL,
    porta: PORTA_API,
    portaSite: PORTA_SITE,
    contaGmail: GMAIL_CONTA ?? null,
    coletaAutomatica: COLETA_AUTOMATICA === 'sim',
    minutosMensagens: COLETA_MENSAGENS_MINUTOS,
    minutosSites: COLETA_SITES_MINUTOS,
    gruposIniciaisTelegram: (TELEGRAM_GRUPOS_INICIAIS ?? '')
      .split(';')
      .map((nome) => nome.trim())
      .filter((nome) => nome !== ''),
    discordLigado: DISCORD_LIGADO === 'sim',
    discord: DISCORD_LIGADO === 'sim' && DISCORD_TOKEN ? canaisDoDiscord(DISCORD_TOKEN, DISCORD_CANAL ?? '') : null,
    pastaDados: resolve(RAIZ, PASTA_DADOS ?? 'dados'),
    arquivoEmpresas: resolve(RAIZ, EMPRESAS_CURADAS ?? 'empresas.json'),
    pastaSincronizacao: PASTA_SINCRONIZACAO ? resolve(RAIZ, PASTA_SINCRONIZACAO) : null,
  };
}

export function carregarConfig(): Config {
  const arquivo = resolve(RAIZ, '.env');
  if (existsSync(arquivo)) process.loadEnvFile(arquivo);
  return lerConfig(process.env);
}

/**
 * Ids separados por vírgula, sem repetir. Um item que não é id de canal (como "ID_DO_PLENO", copiado de um exemplo) fica
 * de fora e é contado, em vez de impedir o radar de abrir. Sem nenhum id válido, o Discord fica sem configuração.
 */
function canaisDoDiscord(token: string, valor: string): { token: string; canais: string[]; ignorados: number } | null {
  const itens = valor
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item !== '');
  const canais = [...new Set(itens.filter((item) => /^\d{15,25}$/.test(item)))];
  const ignorados = itens.filter((item) => !/^\d{15,25}$/.test(item)).length;
  return canais.length > 0 ? { token, canais, ignorados } : null;
}

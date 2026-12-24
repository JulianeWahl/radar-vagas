import { createHash } from 'node:crypto';
import type { PrismaClient } from '../../gerado/prisma/client';

// O banco inteiro vai no pacote, menos o histórico de migrações do Prisma.
// Para decidir se houve "mudança sua", só contam os dados que você cria ou muda. A coleta entra no pacote,
// mas não conta: senão a coleta automática faria o importar recusar sempre.

/** Tabelas que só você muda: entram inteiras na impressão. */
export const TABELAS_SUAS = [
  'Perfil',
  'Habilidade',
  'Idioma',
  'Experiencia',
  // A ligação entre experiências e habilidades, que o Prisma cria sozinho.
  '_ExperienciaToHabilidade',
  'Curriculo',
  'Candidatura',
  'EventoCandidatura',
  'RespostaEditada',
  'RespostaSalva',
] as const;
/** Tabelas da coleta, com uma parte sua: só essa parte entra na impressão. */
export const TABELAS_EM_PARTE = ['Vaga', 'GrupoTelegram'] as const;
/** Tabelas que a coleta e o Top 10 refazem sozinhos. Vão no pacote, mas não contam como mudança sua. */
// O canal do Discord vai junto: no outro computador, a leitura continua de onde parou.
export const TABELAS_DA_COLETA = ['OrigemVaga', 'TopDoDia', 'ItemDoTop', 'EmailLido', 'Coleta', 'CanalDiscord'] as const;

const MIGRACOES = '_prisma_migrations';

// Linhas em texto, em ordem fixa: o mesmo conteúdo dá sempre a mesma impressão.
const comoTexto = (consulta: string) => `SELECT coalesce(string_agg(t::text, E'\\n' ORDER BY t::text), '') AS texto FROM (${consulta}) t`;

const PARTES_SUAS: [string, string][] = [
  ...TABELAS_SUAS.map((tabela): [string, string] => [tabela, `SELECT * FROM "${tabela}"`]),
  // Pular e autorizar são seus; nota, descarte e o resto vêm da coleta.
  ['Vaga:situacao', `SELECT id, fonte, "idExterno", situacao, "motivoPulo" FROM "Vaga" WHERE situacao <> 'nova'`],
  // Vagas que você adicionou ou analisou: o conteúdo é seu.
  [
    'Vaga:suas',
    `SELECT id, fonte, "idExterno", url, "urlCandidatura", titulo, empresa, local, modelo, niveis, tags, descricao, salario, pais, "publicadaEm"
     FROM "Vaga" WHERE fonte IN ('manual', 'analisada')`,
  ],
  ['GrupoTelegram:escolhidos', `SELECT id FROM "GrupoTelegram" WHERE escolhido`],
];

export type Impressao = { hash: string; vazia: boolean };

export type BancoDaSincronizacao = {
  tabelas(): Promise<string[]>;
  migracoes(): Promise<string[]>;
  ler(): Promise<Record<string, Record<string, unknown>[]>>;
  /** Os nomes dos arquivos em dados/curriculos que o banco usa. */
  arquivosDeCurriculo(): Promise<string[]>;
  /** A impressão dos seus dados. extra entra junto, como o arquivo de empresas acompanhadas. */
  impressao(extra: string): Promise<Impressao>;
  /** Troca o conteúdo de todas as tabelas, numa transação só. */
  substituir(tabelas: Record<string, Record<string, unknown>[]>): Promise<void>;
};

const aspas = (nome: string) => `"${nome.replaceAll('"', '""')}"`;

export function criarBancoDaSincronizacao(prisma: PrismaClient): BancoDaSincronizacao {
  async function tabelas(): Promise<string[]> {
    const linhas = await prisma.$queryRawUnsafe<{ nome: string }[]>(
      `SELECT table_name AS nome FROM information_schema.tables
       WHERE table_schema = current_schema() AND table_type = 'BASE TABLE' AND table_name <> $1 ORDER BY table_name`,
      MIGRACOES,
    );
    return linhas.map((linha) => linha.nome);
  }

  // Mães antes das filhas, para as chaves estrangeiras aceitarem cada inclusão.
  async function emOrdemDeInclusao(nomes: string[]): Promise<string[]> {
    const ligacoes = await prisma.$queryRawUnsafe<{ filha: string; mae: string }[]>(
      `SELECT f.relname AS filha, m.relname AS mae FROM pg_constraint c
       JOIN pg_class f ON f.oid = c.conrelid JOIN pg_class m ON m.oid = c.confrelid
       WHERE c.contype = 'f' AND c.connamespace = current_schema()::regnamespace`,
    );
    const ordem: string[] = [];
    const visitando = new Set<string>();
    const visitar = (nome: string) => {
      if (ordem.includes(nome) || visitando.has(nome)) return;
      visitando.add(nome);
      for (const { filha, mae } of ligacoes) if (filha === nome && mae !== nome) visitar(mae);
      ordem.push(nome);
    };
    for (const nome of nomes) visitar(nome);
    return ordem.filter((nome) => nomes.includes(nome));
  }

  return {
    tabelas,

    async migracoes() {
      const linhas = await prisma.$queryRawUnsafe<{ nome: string }[]>(
        `SELECT migration_name AS nome FROM ${MIGRACOES} WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL ORDER BY migration_name`,
      );
      return linhas.map((linha) => linha.nome);
    },

    async ler() {
      const resultado: Record<string, Record<string, unknown>[]> = {};
      for (const tabela of await tabelas()) {
        const [linha] = await prisma.$queryRawUnsafe<{ linhas: Record<string, unknown>[] }[]>(
          `SELECT coalesce(json_agg(t ORDER BY t::text), '[]'::json) AS linhas FROM ${aspas(tabela)} t`,
        );
        resultado[tabela] = linha?.linhas ?? [];
      }
      return resultado;
    },

    async arquivosDeCurriculo() {
      return (await prisma.curriculo.findMany({ select: { arquivo: true }, orderBy: { arquivo: 'asc' } })).map((c) => c.arquivo);
    },

    async impressao(extra) {
      const hash = createHash('sha256');
      let vazia = extra === '';
      for (const [nome, consulta] of PARTES_SUAS) {
        const [linha] = await prisma.$queryRawUnsafe<{ texto: string }[]>(comoTexto(consulta));
        const texto = linha?.texto ?? '';
        if (texto !== '') vazia = false;
        hash.update(`${nome}\n${texto}\n\u0000`);
      }
      hash.update(`arquivos\n${extra}`);
      return { hash: hash.digest('hex'), vazia };
    },

    async substituir(novas) {
      const nomes = await tabelas();
      const ordem = await emOrdemDeInclusao(nomes);
      const sequencias = await prisma.$queryRawUnsafe<{ tabela: string; coluna: string; sequencia: string }[]>(
        `SELECT table_name AS tabela, column_name AS coluna, pg_get_serial_sequence(quote_ident(table_name), column_name) AS sequencia
         FROM information_schema.columns WHERE table_schema = current_schema() AND column_default LIKE 'nextval(%'`,
      );
      await prisma.$transaction(
        async (tx) => {
          await tx.$executeRawUnsafe(`TRUNCATE ${nomes.map(aspas).join(', ')} RESTART IDENTITY`);
          for (const tabela of ordem) {
            const linhas = novas[tabela] ?? [];
            if (linhas.length === 0) continue;
            // O Postgres converte cada campo do JSON para o tipo da coluna, inclusive enums, listas e datas.
            await tx.$executeRawUnsafe(
              `INSERT INTO ${aspas(tabela)} SELECT * FROM json_populate_recordset(NULL::${aspas(tabela)}, $1::json)`,
              JSON.stringify(linhas),
            );
          }
          // O próximo id continua depois do maior que veio no pacote.
          for (const { tabela, coluna, sequencia } of sequencias) {
            await tx.$executeRawUnsafe(
              `SELECT setval($1::regclass, coalesce((SELECT max(${aspas(coluna)}) FROM ${aspas(tabela)}), 0) + 1, false)`,
              sequencia,
            );
          }
        },
        { timeout: 120_000, maxWait: 10_000 },
      );
    },
  };
}

import { PAIS_NAO_INFORMADO, type FiltroVagas, type Lista } from '@radar/contratos';
import type { VagaColetada } from '../../fontes/fonte';
import { Prisma, type PrismaClient, type Situacao, type Vaga } from '../../gerado/prisma/client';

export type ResumoGravacao = { novas: number; atualizadas: number; semMudanca: number };

export type RepositorioVagas = {
  gravarColetadas(fonte: string, coletadas: VagaColetada[]): Promise<ResumoGravacao>;
  buscarPorUrl(url: string): Promise<Vaga | null>;
  /** Devolve null se a vaga já existir. */
  criar(fonte: string, vaga: VagaColetada): Promise<Vaga | null>;
  buscarPorId(id: number): Promise<Vaga | null>;
  /** Devolve null se outra vaga já usa o mesmo link. */
  editar(id: number, dados: Partial<VagaColetada>): Promise<Vaga | null>;
  /** Devolve false se a vaga não existe ou não está na situação esperada. */
  mudarSituacao(id: number, de: Situacao, para: Situacao, motivoPulo: string | null): Promise<boolean>;
  listar(filtro: FiltroVagas): Promise<PaginaDeVagas>;
};

export type PaginaDeVagas = {
  itens: Omit<Vaga, 'descricao'>[];
  total: number;
  paginas: number;
  totais: Record<Lista, number>;
  opcoes: { fontes: string[]; paises: string[] };
};

const POR_PAGINA = 20;

const LISTAS: Record<Lista, Prisma.VagaWhereInput> = {
  fila: { situacao: 'nova', descarte: null },
  puladas: { situacao: 'pulada' },
  descartadas: { situacao: 'nova', descarte: { not: null } },
};

export function criarRepositorioVagas(prisma: PrismaClient): RepositorioVagas {
  return {
    async gravarColetadas(fonte, coletadas) {
      const existentes = await prisma.vaga.findMany({
        where: { fonte, idExterno: { in: coletadas.map((v) => v.idExterno) } },
      });
      const porId = new Map(existentes.map((v) => [v.idExterno, v]));
      const resumo: ResumoGravacao = { novas: 0, atualizadas: 0, semMudanca: 0 };
      const vistaEm = new Date();

      await prisma.$transaction(
        coletadas.map((coletada) => {
          const atual = porId.get(coletada.idExterno);
          if (!atual) resumo.novas++;
          else if (mudou(atual, coletada)) resumo.atualizadas++;
          else resumo.semMudanca++;

          // Só campos do anúncio: a situação é decisão da usuária e nunca entra no update.
          const anuncio = dadosDoAnuncio(coletada);
          return prisma.vaga.upsert({
            where: { fonte_idExterno: { fonte, idExterno: coletada.idExterno } },
            create: { ...anuncio, fonte, idExterno: coletada.idExterno, vistaEm },
            update: { ...anuncio, vistaEm },
          });
        }),
      );
      return resumo;
    },

    buscarPorUrl: (url) => prisma.vaga.findFirst({ where: { url } }),

    criar(fonte, vaga) {
      return nuloSeRepetida(
        prisma.vaga.create({ data: { ...dadosDoAnuncio(vaga), fonte, idExterno: vaga.idExterno } }),
      );
    },

    buscarPorId: (id) => prisma.vaga.findUnique({ where: { id } }),

    editar: (id, dados) => nuloSeRepetida(prisma.vaga.update({ where: { id }, data: dados })),

    async mudarSituacao(id, de, para, motivoPulo) {
      // A condição vai no próprio update: dois cliques seguidos não passam os dois.
      const { count } = await prisma.vaga.updateMany({
        where: { id, situacao: de },
        data: { situacao: para, motivoPulo },
      });
      return count === 1;
    },

    async listar({ lista, notaMin, modelo, pais, fonte, pagina }) {
      const where: Prisma.VagaWhereInput = {
        ...LISTAS[lista],
        ...(notaMin !== undefined && { nota: { gte: notaMin } }),
        ...(modelo && { modelo }),
        ...(pais && { pais: pais === PAIS_NAO_INFORMADO ? null : pais }),
        ...(fonte && { fonte }),
      };
      const semNotaNoFim = { sort: 'desc', nulls: 'last' } as const;
      const [itens, total, fila, puladas, descartadas, fontes, paises] = await prisma.$transaction([
        prisma.vaga.findMany({
          where,
          omit: { descricao: true },
          orderBy: [{ nota: semNotaNoFim }, { publicadaEm: semNotaNoFim }, { id: 'desc' }],
          skip: (pagina - 1) * POR_PAGINA,
          take: POR_PAGINA,
        }),
        prisma.vaga.count({ where }),
        prisma.vaga.count({ where: LISTAS.fila }),
        prisma.vaga.count({ where: LISTAS.puladas }),
        prisma.vaga.count({ where: LISTAS.descartadas }),
        prisma.vaga.findMany({ distinct: ['fonte'], select: { fonte: true }, orderBy: { fonte: 'asc' } }),
        prisma.vaga.findMany({ distinct: ['pais'], select: { pais: true }, orderBy: { pais: 'asc' } }),
      ]);
      return {
        itens,
        total,
        paginas: Math.max(1, Math.ceil(total / POR_PAGINA)),
        totais: { fila, puladas, descartadas },
        opcoes: { fontes: fontes.map((f) => f.fonte), paises: paises.map((p) => p.pais ?? PAIS_NAO_INFORMADO) },
      };
    },
  };
}

async function nuloSeRepetida(gravacao: Promise<Vaga>): Promise<Vaga | null> {
  try {
    return await gravacao;
  } catch (erro) {
    // P2002: a restrição única recusou uma vaga repetida.
    if (erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === 'P2002') return null;
    throw erro;
  }
}

type Anuncio = Omit<VagaColetada, 'idExterno'>;

function dadosDoAnuncio(vaga: Anuncio): Anuncio {
  const { url, titulo, empresa, local, modelo, niveis, tags, descricao, publicadaEm } = vaga;
  return { url, titulo, empresa, local, modelo, niveis, tags, descricao, publicadaEm };
}

function mudou(atual: Vaga, coletada: VagaColetada): boolean {
  return JSON.stringify(dadosDoAnuncio(atual)) !== JSON.stringify(dadosDoAnuncio(coletada));
}

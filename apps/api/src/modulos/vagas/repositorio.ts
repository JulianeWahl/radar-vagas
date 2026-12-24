import { IDADE_MAXIMA_DA_COLETA, PAIS_NAO_INFORMADO, type FiltroVagas, type Lista } from '@radar/contratos';
import { inicioDoDia } from '../../dominio/idade';
import type { Busca, VagaColetada } from '../../fontes/fonte';
import { Prisma, type PrismaClient, type Situacao, type StatusCandidatura, type Vaga } from '../../gerado/prisma/client';
import { FONTE_MANUAL } from './fonte-manual';

export type ResumoGravacao = { novas: number; atualizadas: number; semMudanca: number };

const REPETIDA = { select: { titulo: true, fonte: true, url: true, situacao: true } } as const;
export const INCLUIR = {
  repetidaDe: REPETIDA,
  candidatura: { select: { id: true, status: true } },
  origens: { select: { fonte: true, url: true }, orderBy: { id: 'asc' } },
} as const;

/** A vaga com a que ela parece repetir. */
export type VagaLida = Vaga & {
  repetidaDe: Pick<Vaga, 'titulo' | 'fonte' | 'url' | 'situacao'> | null;
  candidatura: { id: number; status: StatusCandidatura } | null;
  origens: { fonte: string; url: string | null }[];
};

export type RepositorioVagas = {
  /**
   * Marca como encerradas as vagas da fonte que sumiram de uma busca completa e não vazia,
   * a não ser que encerrarSumidas seja false.
   * Vaga nova publicada há mais de IDADE_MAXIMA_DA_COLETA dias não é gravada.
   */
  gravarColetadas(fonte: string, busca: Busca, encerrarSumidas?: boolean): Promise<ResumoGravacao>;
  buscarPorUrl(url: string): Promise<Vaga | null>;
  /** Devolve null se a vaga já existir. */
  criar(fonte: string, vaga: VagaColetada): Promise<Vaga | null>;
  buscarPorId(id: number): Promise<VagaLida | null>;
  /** Devolve null se outra vaga já usa o mesmo link. */
  editar(id: number, dados: Partial<VagaColetada>): Promise<Vaga | null>;
  /** Devolve false se a vaga não existe ou não está na situação esperada. */
  mudarSituacao(id: number, de: Situacao, para: Situacao, motivoPulo: string | null): Promise<boolean>;
  listar(filtro: FiltroVagas): Promise<PaginaDeVagas>;
};

export type PaginaDeVagas = {
  itens: (Omit<VagaLida, 'descricao'> & { maisNoGrupo: number })[];
  total: number;
  antigas: number;
  paginas: number;
  totais: Record<Lista, number>;
  opcoes: { fontes: string[]; paises: string[] };
};

const POR_PAGINA = 20;

const LISTAS: Record<Lista, Prisma.VagaWhereInput> = {
  fila: { situacao: 'nova', descarte: null },
  puladas: { situacao: 'pulada' },
  descartadas: { situacao: 'nova', descarte: { not: null } },
  encerradas: { situacao: 'encerrada' },
};

export function criarRepositorioVagas(prisma: PrismaClient): RepositorioVagas {
  return {
    async gravarColetadas(fonte, { vagas: coletadas, completa }, encerrarSumidas = true) {
      const ids = coletadas.map((v) => v.idExterno);
      const existentes = await prisma.vaga.findMany({
        where: { fonte, idExterno: { in: ids } },
      });
      const porId = new Map(existentes.map((v) => [v.idExterno, v]));
      const resumo: ResumoGravacao = { novas: 0, atualizadas: 0, semMudanca: 0 };
      const vistaEm = new Date();
      const limite = inicioDoDia(IDADE_MAXIMA_DA_COLETA, vistaEm);
      const gravaveis = coletadas.filter(
        (c) => porId.has(c.idExterno) || c.publicadaEm === null || c.publicadaEm >= limite,
      );

      const gravacoes = gravaveis.map((coletada) => {
        const atual = porId.get(coletada.idExterno);
        if (!atual) resumo.novas++;
        else if (mudou(atual, coletada)) resumo.atualizadas++;
        else resumo.semMudanca++;

        // Só campos do anúncio: a situação é decisão da usuária e nunca entra no update.
        const anuncio = dadosDoAnuncio(coletada);
        const data = coletada.publicadaEm && { data: coletada.publicadaEm };
        return prisma.vaga.upsert({
          where: { fonte_idExterno: { fonte, idExterno: coletada.idExterno } },
          create: { ...anuncio, ...data, fonte, idExterno: coletada.idExterno, vistaEm },
          update: { ...anuncio, ...data, vistaEm, encerradaEm: null },
        });
      });
      const encerrar = prisma.vaga.updateMany({
        where: { fonte, idExterno: { notIn: ids }, encerradaEm: null },
        data: { encerradaEm: vistaEm },
      });
      // Uma resposta vazia parece mais uma falha da fonte do que o fim de todas as vagas.
      const encerra = encerrarSumidas && completa && coletadas.length > 0;
      await prisma.$transaction([...gravacoes, ...(encerra ? [encerrar] : [])]);
      return resumo;
    },

    buscarPorUrl: (url) => prisma.vaga.findFirst({ where: { url } }),

    criar(fonte, vaga) {
      return nuloSeRepetida(
        prisma.vaga.create({ data: { ...dadosDoAnuncio(vaga), fonte, idExterno: vaga.idExterno } }),
      );
    },

    buscarPorId: (id) => prisma.vaga.findUnique({ where: { id }, include: INCLUIR }),

    editar: (id, dados) => nuloSeRepetida(prisma.vaga.update({ where: { id }, data: dados })),

    async mudarSituacao(id, de, para, motivoPulo) {
      // A condição vai no próprio update: dois cliques seguidos não passam os dois.
      const { count } = await prisma.vaga.updateMany({
        where: { id, situacao: de },
        data: { situacao: para, motivoPulo },
      });
      return count === 1;
    },

    async listar({ lista, notaMin, modelo, pais, fonte, nivel, plenoPossivel, dias, grupo, pagina }) {
      // Vaga colada não some por idade: a data dela é o dia em que foi colada.
      const idade: Prisma.VagaWhereInput = dias ? { OR: [{ data: { gte: inicioDoDia(dias) } }, { fonte: FONTE_MANUAL }] } : {};
      const semIdade: Prisma.VagaWhereInput = {
        ...LISTAS[lista],
        ...(notaMin !== undefined && { nota: { gte: notaMin } }),
        ...(modelo && { modelo }),
        ...(pais && { pais: pais === PAIS_NAO_INFORMADO ? null : pais }),
        ...(fonte && { fonte }),
        ...(nivel && { niveis: { has: nivel } }),
        ...(plenoPossivel && { plenoPossivel: true }),
        ...(grupo && { grupo }),
      };
      const where = { AND: [semIdade, idade] };
      const naLista = (outra: Lista) => ({ AND: [LISTAS[outra], idade] });
      const semNotaNoFim = { sort: 'desc', nulls: 'last' } as const;
      // Só a fila junta as vagas da mesma empresa: mostra a melhor e conta as outras.
      const agrupar = lista === 'fila' && !grupo;
      // Sem transação: dentro dela, o include faria o Prisma buscar as relações em paralelo na mesma conexão,
      // e o pg avisa que isso vai deixar de funcionar. Fora dela, cada consulta usa uma conexão do pool.
      const [itens, grupos, total, semFiltroDeIdade, fila, puladas, descartadas, encerradas, fontes, paises] = await Promise.all([
        prisma.vaga.findMany({
          where,
          omit: { descricao: true },
          include: INCLUIR,
          orderBy: [
            { encerradaEm: { sort: 'asc', nulls: 'first' } },
            { nota: semNotaNoFim },
            { data: 'desc' },
            { id: 'desc' },
          ],
          ...(agrupar && { distinct: ['grupo'] }),
          ...(!grupo && { skip: (pagina - 1) * POR_PAGINA, take: POR_PAGINA }),
        }),
        prisma.vaga.groupBy({ by: ['grupo'], where, orderBy: { grupo: 'asc' }, _count: { _all: true } }),
        prisma.vaga.count({ where }),
        prisma.vaga.count({ where: semIdade }),
        prisma.vaga.count({ where: naLista('fila') }),
        prisma.vaga.count({ where: naLista('puladas') }),
        prisma.vaga.count({ where: naLista('descartadas') }),
        prisma.vaga.count({ where: naLista('encerradas') }),
        prisma.vaga.findMany({ distinct: ['fonte'], select: { fonte: true }, orderBy: { fonte: 'asc' } }),
        prisma.vaga.findMany({ distinct: ['pais'], select: { pais: true }, orderBy: { pais: 'asc' } }),
      ]);
      const tamanho = new Map(grupos.map((g) => [g.grupo, g._count._all]));
      const linhas = agrupar ? grupos.length : total;
      return {
        itens: itens.map((v) => ({ ...v, maisNoGrupo: agrupar ? (tamanho.get(v.grupo) ?? 1) - 1 : 0 })),
        total,
        antigas: semFiltroDeIdade - total,
        paginas: grupo ? 1 : Math.max(1, Math.ceil(linhas / POR_PAGINA)),
        totais: { fila, puladas, descartadas, encerradas },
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

/** As vagas analisadas à mão podem entrar sem link; as coletadas sempre têm. */
type Anuncio = Omit<VagaColetada, 'idExterno' | 'url'> & { url: string | null };

export function dadosDoAnuncio(vaga: Anuncio): Anuncio {
  const { url, urlCandidatura, titulo, empresa, local, modelo, niveis, tags, descricao, resumida, publicadaEm } = vaga;
  return { url, urlCandidatura, titulo, empresa, local, modelo, niveis, tags, descricao, resumida, publicadaEm };
}

export function mudou(atual: Vaga, coletada: VagaColetada): boolean {
  return JSON.stringify(dadosDoAnuncio(atual)) !== JSON.stringify(dadosDoAnuncio(coletada));
}

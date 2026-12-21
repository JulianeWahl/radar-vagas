import type { VagaColetada } from '../../fontes/fonte';
import { Prisma, type PrismaClient, type Vaga } from '../../gerado/prisma/client';

export type ResumoGravacao = { novas: number; atualizadas: number; semMudanca: number };

export type RepositorioVagas = {
  gravarColetadas(fonte: string, coletadas: VagaColetada[]): Promise<ResumoGravacao>;
  buscarPorUrl(url: string): Promise<Vaga | null>;
  /** Devolve null se a vaga já existir. */
  criar(fonte: string, vaga: VagaColetada): Promise<Vaga | null>;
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

    async criar(fonte, vaga) {
      try {
        return await prisma.vaga.create({
          data: { ...dadosDoAnuncio(vaga), fonte, idExterno: vaga.idExterno },
        });
      } catch (erro) {
        // P2002: a restrição única recusou uma vaga repetida.
        if (erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === 'P2002') return null;
        throw erro;
      }
    },
  };
}

type Anuncio = Omit<VagaColetada, 'idExterno'>;

function dadosDoAnuncio(vaga: Anuncio): Anuncio {
  const { url, titulo, empresa, local, modelo, niveis, tags, descricao, publicadaEm } = vaga;
  return { url, titulo, empresa, local, modelo, niveis, tags, descricao, publicadaEm };
}

function mudou(atual: Vaga, coletada: VagaColetada): boolean {
  return JSON.stringify(dadosDoAnuncio(atual)) !== JSON.stringify(dadosDoAnuncio(coletada));
}

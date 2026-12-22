import { IDADE_PADRAO } from '@radar/contratos';
import { inicioDoDia } from '../../dominio/idade';
import { escolherTop, NOTA_MINIMA_DO_TOP, TAMANHO_DO_TOP } from '../../dominio/top';
import { Prisma, type PrismaClient } from '../../gerado/prisma/client';
import { INCLUIR, type VagaLida } from '../vagas/repositorio';

export type RepositorioTop = {
  /** A lista do dia, já com as reposições, na ordem em que as vagas entraram. */
  doDia(dia: string, agora: Date): Promise<VagaLida[]>;
};

// Ainda decidível: na fila, sem descarte pela nota e sem sinal de encerrada.
const DISPONIVEL = { situacao: 'nova', descarte: null, encerradaEm: null } satisfies Prisma.VagaWhereInput;

const comoData = (dia: string) => new Date(`${dia}T00:00:00Z`);

/** Conflito com outra escolha ao mesmo tempo: a segunda tentativa já encontra a lista pronta. */
function ehConflito(erro: unknown): boolean {
  return erro instanceof Prisma.PrismaClientKnownRequestError && (erro.code === 'P2034' || erro.code === 'P2002');
}

export function criarRepositorioTop(prisma: PrismaClient): RepositorioTop {
  async function doDia(dia: string, agora: Date, tentativa = 1): Promise<VagaLida[]> {
    try {
      return await escolher(dia, agora);
    } catch (erro) {
      if (tentativa < 3 && ehConflito(erro)) return doDia(dia, agora, tentativa + 1);
      throw erro;
    }
  }

  const escolher = (dia: string, agora: Date) =>
    prisma.$transaction(
      async (tx) => {
        const data = comoData(dia);
        const top = await tx.topDoDia.findUnique({
          where: { dia: data },
          include: { itens: { orderBy: { posicao: 'asc' }, include: { vaga: { include: INCLUIR } } } },
        });
        const itens = top?.itens ?? [];
        const disponiveis = itens.map((item) => item.vaga).filter((v) => v.situacao === 'nova' && v.descarte === null && v.encerradaEm === null);
        const tamanho = top?.tamanho ?? TAMANHO_DO_TOP;
        if (top && disponiveis.length >= tamanho) return disponiveis.slice(0, tamanho);

        // Repõe só o que saiu: uma vaga que já esteve na lista hoje não volta como reposição.
        const candidatas = await tx.vaga.findMany({
          where: {
            ...DISPONIVEL,
            nota: { gte: NOTA_MINIMA_DO_TOP },
            repetidaDeId: null,
            data: { gte: inicioDoDia(IDADE_PADRAO, agora) },
            id: { notIn: itens.map((item) => item.vagaId) },
          },
          include: INCLUIR,
          orderBy: [{ nota: 'desc' }, { data: 'desc' }, { id: 'asc' }],
        });
        // Afirmativa para um grupo do perfil vem antes, ainda pela nota e com os mesmos limites.
        const emOrdem = [...candidatas.filter((v) => v.afirmativaParaVoce), ...candidatas.filter((v) => !v.afirmativaParaVoce)];
        const novas = escolherTop(emOrdem, disponiveis, tamanho - disponiveis.length);
        if (!top) await tx.topDoDia.create({ data: { dia: data, tamanho: novas.length } });
        const ultima = itens.at(-1)?.posicao ?? 0;
        if (novas.length > 0) {
          await tx.itemDoTop.createMany({ data: novas.map((vaga, i) => ({ dia: data, vagaId: vaga.id, posicao: ultima + i + 1 })) });
        }
        return [...disponiveis, ...novas];
      },
      // Duas abas abrindo ao mesmo tempo na virada do dia não podem escolher duas listas.
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

  return { doDia };
}

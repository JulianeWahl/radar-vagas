import { IDADE_PADRAO } from '@radar/contratos';
import { inicioDoDia } from '../../dominio/idade';
import { escolherTop, NOTA_MINIMA_DO_TOP, ordenarParaTop, TAMANHO_DO_TOP } from '../../dominio/top';
import { Prisma, type PrismaClient } from '../../gerado/prisma/client';
import { INCLUIR, type VagaLida } from '../vagas/repositorio';

export type PreferenciasDoTop = { priorizarBrasil: boolean };

export type RepositorioTop = {
  /** A lista do dia, já com as reposições, na ordem em que as vagas entraram. */
  doDia(dia: string, agora: Date, preferencias?: PreferenciasDoTop): Promise<VagaLida[]>;
};

// Ainda decidível: na fila, sem descarte pela nota e sem sinal de encerrada.
const DISPONIVEL = { situacao: 'nova', descarte: null, encerradaEm: null } satisfies Prisma.VagaWhereInput;

// O que a escolha precisa saber de cada vaga: situação, empresa, fonte e se é afirmativa para você.
const CAMPOS_DA_ESCOLHA = {
  id: true,
  grupo: true,
  fonte: true,
  situacao: true,
  descarte: true,
  encerradaEm: true,
  afirmativaParaVoce: true,
  plenoPossivel: true,
  nota: true,
  data: true,
  pais: true,
} satisfies Prisma.VagaSelect;

const SEM_PREFERENCIAS: PreferenciasDoTop = { priorizarBrasil: false };

const comoData = (dia: string) => new Date(`${dia}T00:00:00Z`);

/** Conflito com outra escolha ao mesmo tempo: a segunda tentativa já encontra a lista pronta. */
function ehConflito(erro: unknown): boolean {
  return erro instanceof Prisma.PrismaClientKnownRequestError && (erro.code === 'P2034' || erro.code === 'P2002');
}

export function criarRepositorioTop(prisma: PrismaClient): RepositorioTop {
  async function doDia(dia: string, agora: Date, preferencias = SEM_PREFERENCIAS, tentativa = 1): Promise<VagaLida[]> {
    try {
      return await escolher(dia, agora, preferencias);
    } catch (erro) {
      if (tentativa < 3 && ehConflito(erro)) return doDia(dia, agora, preferencias, tentativa + 1);
      throw erro;
    }
  }

  // Dentro da transação, só consultas sem relações. Com include, o Prisma busca as relações em paralelo
  // na mesma conexão, e o pg avisa que isso vai deixar de funcionar. As vagas completas vêm depois.
  const escolher = async (dia: string, agora: Date, preferencias: PreferenciasDoTop): Promise<VagaLida[]> => {
    const ids = await prisma.$transaction(
      async (tx) => {
        const data = comoData(dia);
        const top = await tx.topDoDia.findUnique({ where: { dia: data } });
        const itens = top ? await tx.itemDoTop.findMany({ where: { dia: data }, orderBy: { posicao: 'asc' } }) : [];
        const naLista = await tx.vaga.findMany({ where: { id: { in: itens.map((item) => item.vagaId) } }, select: CAMPOS_DA_ESCOLHA });
        const porId = new Map(naLista.map((v) => [v.id, v]));
        const disponiveis = itens.flatMap((item) => {
          const vaga = porId.get(item.vagaId);
          return vaga && vaga.situacao === 'nova' && vaga.descarte === null && vaga.encerradaEm === null ? [vaga] : [];
        });
        const tamanho = top?.tamanho ?? TAMANHO_DO_TOP;
        if (top && disponiveis.length >= tamanho) return disponiveis.slice(0, tamanho).map((v) => v.id);

        // Repõe só o que saiu: uma vaga que já esteve na lista hoje não volta como reposição.
        const candidatas = await tx.vaga.findMany({
          where: {
            ...DISPONIVEL,
            nota: { gte: NOTA_MINIMA_DO_TOP },
            repetidaDeId: null,
            data: { gte: inicioDoDia(IDADE_PADRAO, agora) },
            id: { notIn: itens.map((item) => item.vagaId) },
          },
          select: CAMPOS_DA_ESCOLHA,
        });
        // Afirmativa para um grupo do perfil vem antes, ainda pela nota e com os mesmos limites.
        const emOrdem = ordenarParaTop(candidatas, preferencias);
        const novas = escolherTop(emOrdem, disponiveis, tamanho - disponiveis.length);
        if (!top) await tx.topDoDia.create({ data: { dia: data, tamanho: novas.length } });
        const ultima = itens.at(-1)?.posicao ?? 0;
        if (novas.length > 0) {
          await tx.itemDoTop.createMany({ data: novas.map((vaga, i) => ({ dia: data, vagaId: vaga.id, posicao: ultima + i + 1 })) });
        }
        return [...disponiveis, ...novas].map((v) => v.id);
      },
      // Duas abas abrindo ao mesmo tempo na virada do dia não podem escolher duas listas.
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    const vagas = await prisma.vaga.findMany({ where: { id: { in: ids } }, include: INCLUIR });
    const porId = new Map(vagas.map((v) => [v.id, v]));
    return ids.flatMap((id) => porId.get(id) ?? []);
  };

  return { doDia };
}

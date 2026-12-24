import {
  DIAS_PARA_COBRAR,
  STATUS_QUE_ESPERAM_RETORNO,
  type CampoPreenchido,
  type CopiaRespostas,
  type CopiaVaga,
  type FiltroCandidaturas,
  type Status,
} from '@radar/contratos';
import { inicioDoDia } from '../../dominio/idade';
import type { Candidatura, EventoCandidatura, Prisma, PrismaClient, TipoEvento } from '../../gerado/prisma/client';

export type CandidaturaLida = Candidatura & {
  curriculo: { id: number; nome: string; idioma: 'pt' | 'en'; formato: 'pdf' | 'docx' };
  eventos: EventoCandidatura[];
};

export type NovaCandidatura = {
  vagaId: number;
  curriculoId: number;
  empresa: string | null;
  cargo: string;
  copiaVaga: CopiaVaga;
  copiaRespostas: CopiaRespostas;
  agora: Date;
};

export type NovoEvento = {
  tipo: TipoEvento;
  /** O status que a candidatura precisa ter: se mudou no meio do caminho, nada é gravado. */
  deStatus: Status;
  paraStatus: Status | null;
  observacao: string | null;
  ocorridoEm: Date;
  /** Só no Enviei do painel da extensão. */
  copiaPreenchimento?: CampoPreenchido[];
};

export type RepositorioCandidaturas = {
  /** Devolve null se a vaga não estava mais na fila. */
  autorizar(dados: NovaCandidatura): Promise<number | null>;
  buscar(id: number): Promise<CandidaturaLida | null>;
  listar(
    filtro: FiltroCandidaturas,
    hoje: Date,
  ): Promise<{ itens: Candidatura[]; totais: Partial<Record<Status, number>>; paraCobrar: number }>;
  /** Devolve false se o status não era mais o esperado. */
  registrarEvento(candidatura: Candidatura, evento: NovoEvento): Promise<boolean>;
  anotar(id: number, anotacoes: string): Promise<boolean>;
  /** Já como enviada: a candidatura foi feita direto no site. Devolve null se a vaga não estava mais na fila. */
  registrarDireta(dados: Omit<NovaCandidatura, 'copiaRespostas'> & { copiaRespostas: CopiaRespostas; observacao: string }): Promise<number | null>;
  /** Apaga a candidatura e devolve a vaga à fila. Devolve false se ela já mudou. */
  desfazerDireta(id: number, vagaId: number): Promise<boolean>;
  /** Autorizadas ou enviadas a partir da data. */
  desde(data: Date): Promise<Candidatura[]>;
  /** "Vaga encerrada" numa vaga sem candidatura: sai da fila. Devolve false se ela não estava mais na fila. */
  encerrarVaga(vagaId: number): Promise<boolean>;
  /** Devolve a vaga encerrada à fila. Devolve false se ela não estava encerrada. */
  reabrirVaga(vagaId: number): Promise<boolean>;
};

const INCLUIR = {
  curriculo: { select: { id: true, nome: true, idioma: true, formato: true } },
  eventos: { orderBy: [{ ocorridoEm: 'asc' }, { id: 'asc' }] },
} satisfies Prisma.CandidaturaInclude;

/** Esperando retorno e sem novidade há 7 dias do calendário ou mais. */
export const paraCobrar = (hoje: Date): Prisma.CandidaturaWhereInput => ({
  status: { in: [...STATUS_QUE_ESPERAM_RETORNO] },
  ultimoEventoEm: { lt: inicioDoDia(DIAS_PARA_COBRAR - 1, hoje) },
});

export function criarRepositorioCandidaturas(prisma: PrismaClient): RepositorioCandidaturas {
  return {
    autorizar: ({ vagaId, curriculoId, empresa, cargo, copiaVaga, copiaRespostas, agora }) =>
      prisma.$transaction(async (tx) => {
        // Condicional: dois cliques ao mesmo tempo não criam duas candidaturas.
        const { count } = await tx.vaga.updateMany({ where: { id: vagaId, situacao: 'nova' }, data: { situacao: 'autorizada' } });
        if (count !== 1) return null;
        const criada = await tx.candidatura.create({
          data: {
            vagaId,
            curriculoId,
            empresa,
            cargo,
            copiaVaga,
            copiaRespostas,
            autorizadaEm: agora,
            ultimoEventoEm: agora,
            eventos: { create: { tipo: 'mudanca_status', paraStatus: 'autorizada', ocorridoEm: agora } },
          },
        });
        return criada.id;
      }),

    registrarDireta: ({ vagaId, curriculoId, empresa, cargo, copiaVaga, copiaRespostas, agora, observacao }) =>
      prisma.$transaction(async (tx) => {
        const { count } = await tx.vaga.updateMany({ where: { id: vagaId, situacao: 'nova' }, data: { situacao: 'autorizada' } });
        if (count !== 1) return null;
        const criada = await tx.candidatura.create({
          data: {
            vagaId,
            curriculoId,
            empresa,
            cargo,
            copiaVaga,
            copiaRespostas,
            status: 'enviada',
            autorizadaEm: agora,
            enviadaEm: agora,
            ultimoEventoEm: agora,
            eventos: { create: { tipo: 'mudanca_status', paraStatus: 'enviada', observacao, ocorridoEm: agora } },
          },
        });
        return criada.id;
      }),

    desfazerDireta: (id, vagaId) =>
      prisma.$transaction(async (tx) => {
        // Só a candidatura que ainda tem um evento: se você já registrou outra coisa, não some nada.
        const eventos = await tx.eventoCandidatura.count({ where: { candidaturaId: id } });
        if (eventos !== 1) return false;
        const { count } = await tx.candidatura.deleteMany({ where: { id, vagaId, status: 'enviada' } });
        if (count !== 1) return false;
        await tx.vaga.updateMany({ where: { id: vagaId, situacao: 'autorizada' }, data: { situacao: 'nova' } });
        return true;
      }),

    desde: (data) =>
      prisma.candidatura.findMany({
        where: { OR: [{ autorizadaEm: { gte: data } }, { enviadaEm: { gte: data } }] },
        orderBy: { autorizadaEm: 'desc' },
      }),

    buscar: (id) => prisma.candidatura.findUnique({ where: { id }, include: INCLUIR }),

    async encerrarVaga(vagaId) {
      const { count } = await prisma.vaga.updateMany({ where: { id: vagaId, situacao: 'nova' }, data: { situacao: 'encerrada' } });
      return count === 1;
    },

    async reabrirVaga(vagaId) {
      const { count } = await prisma.vaga.updateMany({ where: { id: vagaId, situacao: 'encerrada' }, data: { situacao: 'nova' } });
      return count === 1;
    },

    async listar({ status, cobrar, busca }, hoje) {
      const where: Prisma.CandidaturaWhereInput = {
        AND: [
          status ? { status } : {},
          cobrar ? paraCobrar(hoje) : {},
          busca
            ? { OR: [{ empresa: { contains: busca, mode: 'insensitive' } }, { cargo: { contains: busca, mode: 'insensitive' } }] }
            : {},
        ],
      };
      const [itens, grupos, quantasCobrar] = await Promise.all([
        prisma.candidatura.findMany({ where, orderBy: [{ ultimoEventoEm: 'desc' }, { id: 'desc' }] }),
        prisma.candidatura.groupBy({ by: ['status'], _count: { _all: true } }),
        prisma.candidatura.count({ where: paraCobrar(hoje) }),
      ]);
      const totais = Object.fromEntries(grupos.map((g) => [g.status, g._count._all]));
      return { itens, totais, paraCobrar: quantasCobrar };
    },

    registrarEvento: (candidatura, { tipo, deStatus, paraStatus, observacao, ocorridoEm, copiaPreenchimento }) =>
      prisma.$transaction(async (tx) => {
        const enviada = paraStatus === 'enviada' && candidatura.enviadaEm === null;
        const { count } = await tx.candidatura.updateMany({
          where: { id: candidatura.id, status: deStatus },
          data: {
            ...(paraStatus && { status: paraStatus }),
            ...(enviada && { enviadaEm: ocorridoEm }),
            ...(copiaPreenchimento && { copiaPreenchimento }),
            // Um evento com data anterior não faz a última novidade voltar no tempo.
            ultimoEventoEm: ocorridoEm > candidatura.ultimoEventoEm ? ocorridoEm : candidatura.ultimoEventoEm,
          },
        });
        if (count !== 1) return false;
        await tx.eventoCandidatura.create({
          data: { candidaturaId: candidatura.id, tipo, deStatus, paraStatus, observacao, ocorridoEm },
        });
        return true;
      }),

    async anotar(id, anotacoes) {
      const { count } = await prisma.candidatura.updateMany({ where: { id }, data: { anotacoes } });
      return count === 1;
    },
  };
}

import type { PrismaClient } from '../../gerado/prisma/client';

/** O que a tela Empresas precisa de uma vaga. A descrição serve só para o filtro de tecnologia. */
import type { VagaAberta } from '@radar/contratos';

export type VagasDasEmpresas = {
  /** As vagas com empresa que continuam abertas: nem encerradas por você, nem sumidas da fonte, nem repetidas. */
  abertas(): Promise<VagaAberta[]>;
};

export function criarVagasDasEmpresas(prisma: PrismaClient): VagasDasEmpresas {
  return {
    async abertas() {
      const vagas = await prisma.vaga.findMany({
        where: { empresa: { not: null }, encerradaEm: null, repetidaDeId: null, situacao: { not: 'encerrada' } },
        select: { id: true, titulo: true, empresa: true, descricao: true, nota: true, vistaEm: true, criadaEm: true },
        orderBy: [{ criadaEm: 'desc' }, { id: 'desc' }],
      });
      return vagas.flatMap((v) =>
        v.empresa === null ? [] : [{ ...v, empresa: v.empresa, vistaEm: v.vistaEm.toISOString(), criadaEm: v.criadaEm.toISOString() }],
      );
    },
  };
}

import type { AlertaLido } from '../../fontes/alertas';
import type { EmailLido, PrismaClient } from '../../gerado/prisma/client';
import { gravarVagasSoltas, type ResumoGravacao } from '../vagas/gravar-soltas';

export type { ResumoGravacao };

export type RepositorioAlertas = {
  idsJaLidos(gmailIds: string[]): Promise<Set<string>>;
  /** Grava as vagas e marca o e-mail como lido na mesma transação: uma falha no meio não deixa e-mail lido sem vaga. */
  gravar(gmailId: string, alerta: AlertaLido, agora?: Date): Promise<ResumoGravacao>;
  ultimaLeitura(): Promise<Date | null>;
  quantosLidos(): Promise<number>;
  naoReconhecidos(limite: number): Promise<Pick<EmailLido, 'fonte' | 'remetente' | 'assunto' | 'recebidoEm'>[]>;
};

export function criarRepositorioAlertas(prisma: PrismaClient): RepositorioAlertas {
  return {
    async idsJaLidos(gmailIds) {
      const lidos = await prisma.emailLido.findMany({ where: { gmailId: { in: gmailIds } }, select: { gmailId: true } });
      return new Set(lidos.map(({ gmailId }) => gmailId));
    },

    gravar(gmailId, alerta, agora = new Date()) {
      return prisma.$transaction(async (tx) => {
        const { fonte, vagas } = alerta;
        const resumo = fonte && vagas ? await gravarVagasSoltas(tx, fonte, vagas, agora) : { novas: 0, atualizadas: 0, semMudanca: 0 };
        await tx.emailLido.create({
          data: {
            gmailId,
            fonte,
            remetente: alerta.remetente,
            assunto: alerta.assunto,
            recebidoEm: alerta.recebidoEm,
            reconhecido: vagas !== null,
            vagas: vagas?.length ?? 0,
            lidoEm: agora,
          },
        });
        return resumo;
      });
    },

    async ultimaLeitura() {
      const ultimo = await prisma.emailLido.findFirst({ orderBy: { lidoEm: 'desc' }, select: { lidoEm: true } });
      return ultimo?.lidoEm ?? null;
    },

    quantosLidos: () => prisma.emailLido.count(),

    naoReconhecidos: (limite) =>
      prisma.emailLido.findMany({
        where: { reconhecido: false },
        orderBy: { recebidoEm: 'desc' },
        take: limite,
        select: { fonte: true, remetente: true, assunto: true, recebidoEm: true },
      }),
  };
}

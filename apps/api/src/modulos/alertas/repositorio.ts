import { IDADE_PADRAO } from '@radar/contratos';
import { inicioDoDia } from '../../dominio/idade';
import { chaveDoCargo } from '../../dominio/repetidas';
import type { AlertaLido } from '../../fontes/alertas';
import type { EmailLido, PrismaClient } from '../../gerado/prisma/client';
import { dadosDoAnuncio, mudou } from '../vagas/repositorio';

export type ResumoGravacao = { novas: number; atualizadas: number; semMudanca: number };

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
        const resumo: ResumoGravacao = { novas: 0, atualizadas: 0, semMudanca: 0 };
        const { fonte, vagas } = alerta;
        if (fonte && vagas) {
          const existentes = new Map(
            (await tx.vaga.findMany({ where: { fonte, idExterno: { in: vagas.map((v) => v.idExterno) } } })).map((v) => [v.idExterno, v]),
          );
          // Para achar a mesma vaga vinda de outra fonte: mesma empresa e mesmo título.
          const porCargo = new Map<string, { id: number; fonte: string }>();
          for (const vaga of await tx.vaga.findMany({ where: { empresa: { not: null } }, select: { id: true, fonte: true, empresa: true, titulo: true }, orderBy: { id: 'asc' } })) {
            const chave = chaveDoCargo(vaga.empresa, vaga.titulo);
            if (chave && !porCargo.has(chave)) porCargo.set(chave, vaga);
          }
          const limite = inicioDoDia(IDADE_PADRAO, agora);

          for (const coletada of vagas) {
            const atual = existentes.get(coletada.idExterno);
            if (atual) {
              const mudouAnuncio = mudou(atual, coletada);
              if (mudouAnuncio) resumo.atualizadas++;
              else resumo.semMudanca++;
              // Só campos do anúncio: a situação é decisão da usuária e nunca entra no update.
              await tx.vaga.update({ where: { id: atual.id }, data: { ...dadosDoAnuncio(coletada), vistaEm: agora, encerradaEm: null } });
              continue;
            }
            const chave = chaveDoCargo(coletada.empresa, coletada.titulo);
            const mesma = chave ? porCargo.get(chave) : undefined;
            if (mesma) {
              resumo.semMudanca++;
              // Mesma fonte com outro id (o local mudou, por exemplo): é a mesma vaga, só foi vista de novo.
              if (mesma.fonte !== fonte) {
                await tx.origemVaga.upsert({
                  where: { vagaId_fonte: { vagaId: mesma.id, fonte } },
                  create: { vagaId: mesma.id, fonte, url: coletada.url, vistaEm: agora },
                  update: { url: coletada.url, vistaEm: agora },
                });
              }
              await tx.vaga.update({ where: { id: mesma.id }, data: { vistaEm: agora } });
              continue;
            }
            if (coletada.publicadaEm && coletada.publicadaEm < limite) continue;
            resumo.novas++;
            const criada = await tx.vaga.create({
              data: { ...dadosDoAnuncio(coletada), ...(coletada.publicadaEm && { data: coletada.publicadaEm }), fonte, idExterno: coletada.idExterno, vistaEm: agora },
            });
            if (chave) porCargo.set(chave, { id: criada.id, fonte });
          }
        }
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

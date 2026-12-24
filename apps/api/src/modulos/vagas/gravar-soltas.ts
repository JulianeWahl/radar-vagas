import { IDADE_MAXIMA_DA_COLETA } from '@radar/contratos';
import { inicioDoDia } from '../../dominio/idade';
import { chaveDoCargo } from '../../dominio/repetidas';
import type { VagaColetada } from '../../fontes/fonte';
import type { Prisma } from '../../gerado/prisma/client';
import { dadosDoAnuncio, mudou } from './repositorio';

export type ResumoGravacao = { novas: number; atualizadas: number; semMudanca: number };

/**
 * Grava vagas que chegam soltas, uma mensagem por vez: alertas por e-mail e grupos do Telegram.
 * Diferente da coleta do GitHub, nunca marca vaga como encerrada, porque a fonte não traz a lista completa.
 * A mesma vaga já vista em outra fonte (mesmo link de candidatura, ou mesma empresa e título) vira só mais uma origem.
 */
export async function gravarVagasSoltas(
  tx: Prisma.TransactionClient,
  fonte: string,
  vagas: VagaColetada[],
  agora: Date,
): Promise<ResumoGravacao> {
  const resumo: ResumoGravacao = { novas: 0, atualizadas: 0, semMudanca: 0 };
  const existentes = new Map(
    (await tx.vaga.findMany({ where: { fonte, idExterno: { in: vagas.map((v) => v.idExterno) } } })).map((v) => [v.idExterno, v]),
  );
  // Para achar a mesma vaga vinda de outra fonte: mesma empresa e mesmo título.
  const porCargo = new Map<string, { id: number; fonte: string }>();
  for (const vaga of await tx.vaga.findMany({
    where: { empresa: { not: null } },
    select: { id: true, fonte: true, empresa: true, titulo: true },
    orderBy: { id: 'asc' },
  })) {
    const chave = chaveDoCargo(vaga.empresa, vaga.titulo);
    if (chave && !porCargo.has(chave)) porCargo.set(chave, vaga);
  }
  const limite = inicioDoDia(IDADE_MAXIMA_DA_COLETA, agora);

  for (const coletada of vagas) {
    const atual = existentes.get(coletada.idExterno);
    if (atual) {
      if (mudou(atual, coletada)) resumo.atualizadas++;
      else resumo.semMudanca++;
      // Só campos do anúncio: a situação é decisão da usuária e nunca entra no update.
      await tx.vaga.update({ where: { id: atual.id }, data: { ...dadosDoAnuncio(coletada), vistaEm: agora, encerradaEm: null } });
      continue;
    }
    const chave = chaveDoCargo(coletada.empresa, coletada.titulo);
    const mesma = (chave ? porCargo.get(chave) : undefined) ?? (await mesmoLink(tx, coletada.urlCandidatura));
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
      data: {
        ...dadosDoAnuncio(coletada),
        ...(coletada.publicadaEm && { data: coletada.publicadaEm }),
        fonte,
        idExterno: coletada.idExterno,
        vistaEm: agora,
      },
    });
    if (chave) porCargo.set(chave, { id: criada.id, fonte });
  }
  return resumo;
}

/** A vaga já no radar com este link, como anúncio ou como link de candidatura. */
export function mesmoLink(
  tx: Prisma.TransactionClient,
  link: string | null,
): Promise<{ id: number; fonte: string } | null> {
  if (link === null) return Promise.resolve(null);
  return tx.vaga.findFirst({
    where: { OR: [{ url: link }, { urlCandidatura: link }] },
    select: { id: true, fonte: true },
    orderBy: { id: 'asc' },
  });
}

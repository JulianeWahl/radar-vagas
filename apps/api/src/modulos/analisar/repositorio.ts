import { FONTE_ANALISADA } from '@radar/contratos';
import { chaveDoCargo } from '../../dominio/repetidas';
import type { Prisma, PrismaClient } from '../../gerado/prisma/client';
import { mesmoLink } from '../vagas/gravar-soltas';
import { dadosDoAnuncio } from '../vagas/repositorio';
import type { VagaColetada } from '../../fontes/fonte';

/** Uma vaga analisada pode não ter link. */
export type VagaParaGuardar = Omit<VagaColetada, 'url'> & { url: string | null };

export type VagaNoRadar = { id: number; titulo: string; situacao: string; fonte: string };

export type RepositorioAnalise = {
  /** A mesma vaga já no radar: pelo link, ou pela empresa e título. */
  buscarMesma(link: string | null, empresa: string | null, titulo: string): Promise<VagaNoRadar | null>;
  /** Cria a vaga, ou, se ela já existe, guarda só mais uma origem. */
  salvar(vaga: VagaParaGuardar, agora?: Date): Promise<{ vagaId: number; jaExistia: boolean }>;
};

async function procurar(tx: Prisma.TransactionClient, link: string | null, empresa: string | null, titulo: string): Promise<VagaNoRadar | null> {
  const select = { id: true, titulo: true, situacao: true, fonte: true } as const;
  const porLink = await mesmoLink(tx, link);
  if (porLink) return tx.vaga.findUnique({ where: { id: porLink.id }, select });
  const chave = chaveDoCargo(empresa, titulo);
  if (!chave) return null;
  const mesmaEmpresa = await tx.vaga.findMany({ where: { empresa: { not: null } }, select: { ...select, empresa: true }, orderBy: { id: 'asc' } });
  const achada = mesmaEmpresa.find((v) => chaveDoCargo(v.empresa, v.titulo) === chave);
  return achada ? { id: achada.id, titulo: achada.titulo, situacao: achada.situacao, fonte: achada.fonte } : null;
}

export function criarRepositorioAnalise(prisma: PrismaClient): RepositorioAnalise {
  return {
    buscarMesma: (link, empresa, titulo) => procurar(prisma, link, empresa, titulo),

    salvar(vaga, agora = new Date()) {
      return prisma.$transaction(async (tx) => {
        const mesma = await procurar(tx, vaga.url, vaga.empresa, vaga.titulo);
        if (mesma) {
          if (mesma.fonte !== FONTE_ANALISADA) {
            await tx.origemVaga.upsert({
              where: { vagaId_fonte: { vagaId: mesma.id, fonte: FONTE_ANALISADA } },
              create: { vagaId: mesma.id, fonte: FONTE_ANALISADA, url: vaga.url, vistaEm: agora },
              update: { url: vaga.url, vistaEm: agora },
            });
          }
          return { vagaId: mesma.id, jaExistia: true };
        }
        const criada = await tx.vaga.create({
          data: { ...dadosDoAnuncio(vaga), fonte: FONTE_ANALISADA, idExterno: vaga.idExterno, vistaEm: agora },
        });
        return { vagaId: criada.id, jaExistia: false };
      });
    },
  };
}

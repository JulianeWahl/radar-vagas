import { esquemaCopiaRespostas, esquemaCopiaVaga, type CopiaRespostas, type CopiaVaga } from '@radar/contratos';
import type { PrismaClient } from '../../gerado/prisma/client';

export type CandidaturaFaltaEnviar = {
  id: number;
  vagaId: number;
  cargo: string;
  empresa: string | null;
  autorizadaEm: Date;
  curriculo: { id: number; nome: string; formato: 'pdf' | 'docx' };
  vaga: CopiaVaga;
  respostas: CopiaRespostas;
};

export type RepositorioExtensao = {
  /** As candidaturas autorizadas que ainda não foram enviadas, da mais recente para a mais antiga. */
  faltaEnviar(): Promise<CandidaturaFaltaEnviar[]>;
};

export function criarRepositorioExtensao(prisma: PrismaClient): RepositorioExtensao {
  return {
    async faltaEnviar() {
      const lidas = await prisma.candidatura.findMany({
        where: { status: 'autorizada' },
        orderBy: [{ autorizadaEm: 'desc' }, { id: 'desc' }],
        select: {
          id: true,
          vagaId: true,
          cargo: true,
          empresa: true,
          autorizadaEm: true,
          copiaVaga: true,
          copiaRespostas: true,
          curriculo: { select: { id: true, nome: true, formato: true } },
        },
      });
      return lidas.map(({ copiaVaga, copiaRespostas, ...c }) => ({
        ...c,
        vaga: esquemaCopiaVaga.parse(copiaVaga),
        respostas: esquemaCopiaRespostas.parse(copiaRespostas),
      }));
    },
  };
}

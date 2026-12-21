import type { IdiomaTexto } from '@radar/contratos';
import type { PrismaClient } from '../../gerado/prisma/client';

export type RespostaGuardada = { pergunta: string; texto: string };

export type RepositorioRespostas = {
  listar(vagaId: number, idioma: IdiomaTexto): Promise<RespostaGuardada[]>;
  gravar(vagaId: number, idioma: IdiomaTexto, resposta: RespostaGuardada): Promise<void>;
  apagar(vagaId: number, idioma: IdiomaTexto, pergunta: string): Promise<void>;
};

export function criarRepositorioRespostas(prisma: PrismaClient): RepositorioRespostas {
  return {
    listar: (vagaId, idioma) =>
      prisma.respostaEditada.findMany({
        where: { vagaId, idioma },
        select: { pergunta: true, texto: true },
        orderBy: { pergunta: 'asc' },
      }),
    async gravar(vagaId, idioma, { pergunta, texto }) {
      await prisma.respostaEditada.upsert({
        where: { vagaId_idioma_pergunta: { vagaId, idioma, pergunta } },
        create: { vagaId, idioma, pergunta, texto },
        update: { texto },
      });
    },
    async apagar(vagaId, idioma, pergunta) {
      await prisma.respostaEditada.deleteMany({ where: { vagaId, idioma, pergunta } });
    },
  };
}

import type { IdiomaTexto } from '@radar/contratos';
import { Prisma, type Curriculo, type PrismaClient } from '../../gerado/prisma/client';

export type RepositorioCurriculos = {
  /** Do mais recente para o mais antigo. */
  listar(idioma?: IdiomaTexto): Promise<Curriculo[]>;
  buscar(id: number): Promise<Curriculo | null>;
  /** Devolve null se o mesmo conteúdo já foi enviado. */
  criar(dados: Omit<Curriculo, 'id' | 'enviadoEm'>): Promise<Curriculo | null>;
  /** Devolve false se uma candidatura usa o currículo. */
  apagar(id: number): Promise<boolean>;
};

export function criarRepositorioCurriculos(prisma: PrismaClient): RepositorioCurriculos {
  return {
    listar: (idioma) => prisma.curriculo.findMany({ where: { ...(idioma && { idioma }) }, orderBy: { id: 'desc' } }),
    buscar: (id) => prisma.curriculo.findUnique({ where: { id } }),
    async criar(dados) {
      try {
        return await prisma.curriculo.create({ data: dados });
      } catch (erro) {
        // P2002: a restrição única do hash recusou o mesmo conteúdo.
        if (erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === 'P2002') return null;
        throw erro;
      }
    },
    async apagar(id) {
      try {
        await prisma.curriculo.deleteMany({ where: { id } });
        return true;
      } catch (erro) {
        // P2003: a chave estrangeira da candidatura recusou apagar.
        if (erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === 'P2003') return false;
        throw erro;
      }
    },
  };
}

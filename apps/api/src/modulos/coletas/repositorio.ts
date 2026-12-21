import type { Coleta, PrismaClient } from '../../gerado/prisma/client';

export type NovaColeta = Omit<Coleta, 'id'>;

export type RepositorioColetas = {
  registrar(coletas: NovaColeta[]): Promise<void>;
  ultimas(): Promise<NovaColeta[]>;
};

export function criarRepositorioColetas(prisma: PrismaClient): RepositorioColetas {
  return {
    async registrar(coletas) {
      await prisma.coleta.createMany({ data: coletas });
    },
    ultimas: () => prisma.coleta.findMany({ distinct: ['fonte'], orderBy: [{ fonte: 'asc' }, { id: 'desc' }] }),
  };
}

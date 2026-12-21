import type { Coleta, PrismaClient } from '../../gerado/prisma/client';

export type NovaColeta = Omit<Coleta, 'id'>;

export type RepositorioColetas = {
  registrar(coletas: NovaColeta[]): Promise<void>;
  ultimas(): Promise<NovaColeta[]>;
  /** Quantas vagas a última coleta bem-sucedida da fonte recebeu, ou null se não houver. */
  recebidasAntes(fonte: string): Promise<number | null>;
};

export function criarRepositorioColetas(prisma: PrismaClient): RepositorioColetas {
  return {
    async registrar(coletas) {
      await prisma.coleta.createMany({ data: coletas });
    },
    ultimas: () => prisma.coleta.findMany({ distinct: ['fonte'], orderBy: [{ fonte: 'asc' }, { id: 'desc' }] }),
    async recebidasAntes(fonte) {
      const anterior = await prisma.coleta.findFirst({
        where: { fonte, resultado: 'sucesso', recebidas: { not: null } },
        orderBy: { id: 'desc' },
      });
      return anterior?.recebidas ?? null;
    },
  };
}

import type { Perfil } from '@radar/contratos';
import type { PrismaClient } from '../../gerado/prisma/client';

// O sistema tem uma usuária só, então o perfil é sempre a linha 1.
const ID = 1;

export type RepositorioPerfil = {
  ler(): Promise<Perfil | null>;
  salvar(perfil: Perfil): Promise<void>;
};

export function criarRepositorioPerfil(prisma: PrismaClient): RepositorioPerfil {
  return {
    ler: () =>
      prisma.perfil.findUnique({
        where: { id: ID },
        select: {
          nome: true,
          anosExperiencia: true,
          cursoConcluido: true,
          cidadesProximas: true,
          habilidades: { select: { nome: true, sinonimos: true, grupo: true, foco: true }, orderBy: { id: 'asc' } },
          idiomas: { select: { nome: true, nivel: true }, orderBy: { id: 'asc' } },
        },
      }),

    async salvar({ habilidades, idiomas, ...dados }) {
      const listas = { habilidades: { create: habilidades }, idiomas: { create: idiomas } };
      await prisma.$transaction([
        prisma.habilidade.deleteMany({ where: { perfilId: ID } }),
        prisma.idioma.deleteMany({ where: { perfilId: ID } }),
        prisma.perfil.upsert({
          where: { id: ID },
          create: { id: ID, ...dados, ...listas },
          update: { ...dados, ...listas },
        }),
      ]);
    },
  };
}

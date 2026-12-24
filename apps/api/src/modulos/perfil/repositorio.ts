import { esquemaBuscaRapida, esquemaGrupoAfirmativo, type Perfil } from '@radar/contratos';
import { Prisma, type PrismaClient } from '../../gerado/prisma/client';

// O sistema tem uma usuária só, então o perfil é sempre a linha 1.
const ID = 1;
const SEM_CHAVES = { omit: { id: true, perfilId: true }, orderBy: { id: 'asc' } } as const;

export type RepositorioPerfil = {
  ler(): Promise<Perfil | null>;
  salvar(perfil: Perfil): Promise<void>;
};

export function criarRepositorioPerfil(prisma: PrismaClient): RepositorioPerfil {
  return {
    async ler() {
      const perfil = await prisma.perfil.findUnique({
        where: { id: ID },
        omit: { id: true },
        include: {
          habilidades: SEM_CHAVES,
          idiomas: SEM_CHAVES,
          experiencias: { ...SEM_CHAVES, include: { habilidades: { select: { nome: true }, orderBy: { id: 'asc' } } } },
        },
      });
      return (
        perfil && {
          ...perfil,
          // O banco guarda texto: um grupo que saiu da lista é ignorado.
          gruposAfirmativos: perfil.gruposAfirmativos.flatMap((g) => esquemaGrupoAfirmativo.safeParse(g).data ?? []),
          // Um JSON que não passa no esquema volta às buscas padrão, em vez de quebrar a tela.
          buscasRapidas: esquemaBuscaRapida.array().safeParse(perfil.buscasRapidas).data ?? null,
          experiencias: perfil.experiencias.map((e) => ({ ...e, habilidades: e.habilidades.map((h) => h.nome) })),
        }
      );
    },

    // A tela manda o perfil inteiro, então as listas são regravadas em vez de comparadas item a item.
    async salvar({ habilidades, idiomas, experiencias, buscasRapidas, ...resto }) {
      const dados = { ...resto, buscasRapidas: buscasRapidas ?? Prisma.DbNull };
      const doPerfil = { where: { perfilId: ID } };
      const listas = { habilidades: { create: habilidades }, idiomas: { create: idiomas } };
      await prisma.$transaction([
        prisma.experiencia.deleteMany(doPerfil),
        prisma.habilidade.deleteMany(doPerfil),
        prisma.idioma.deleteMany(doPerfil),
        prisma.perfil.upsert({
          where: { id: ID },
          create: { id: ID, ...dados, ...listas },
          update: { ...dados, ...listas },
        }),
        ...experiencias.map(({ habilidades: nomes, ...experiencia }) =>
          prisma.experiencia.create({
            data: {
              ...experiencia,
              perfil: { connect: { id: ID } },
              habilidades: { connect: nomes.map((nome) => ({ perfilId_nome: { perfilId: ID, nome } })) },
            },
          }),
        ),
      ]);
    },
  };
}

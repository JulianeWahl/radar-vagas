import { avaliarVaga } from '../../dominio/nota';
import type { PrismaClient } from '../../gerado/prisma/client';
import type { RepositorioPerfil } from '../perfil/repositorio';
import { FONTE_MANUAL } from '../vagas/fonte-manual';

/** Recalcula a nota de todas as vagas. Devolve quantas mudaram, ou null se não há perfil. */
export type AvaliarVagas = () => Promise<number | null>;

export function criarAvaliarVagas(prisma: PrismaClient, perfis: Pick<RepositorioPerfil, 'ler'>): AvaliarVagas {
  return async () => {
    const perfil = await perfis.ler();
    if (!perfil) return null;

    const vagas = await prisma.vaga.findMany();
    const mudancas = vagas.flatMap((vaga) => {
      const nova = avaliarVaga({ ...vaga, colada: vaga.fonte === FONTE_MANUAL }, perfil);
      const atual = { nota: vaga.nota, motivos: vaga.motivos, descarte: vaga.descarte };
      return iguais(atual, nova) ? [] : [prisma.vaga.update({ where: { id: vaga.id }, data: nova })];
    });
    await prisma.$transaction(mudancas);
    return mudancas.length;
  };
}

type Comparavel = { nota: number | null; motivos: unknown; descarte: string | null };

// O PostgreSQL reordena as chaves do JSON, então a comparação é campo a campo.
function iguais(a: Comparavel, b: Comparavel): boolean {
  const resumir = (motivos: unknown) =>
    (motivos as { texto: string; pontos: number }[]).map((m) => `${m.pontos} ${m.texto}`).join('\n');
  return a.nota === b.nota && a.descarte === b.descarte && resumir(a.motivos) === resumir(b.motivos);
}

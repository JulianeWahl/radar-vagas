import { esquemaAvaliacao } from '@radar/contratos';
import { lerPais, lerSalario } from '../../dominio/leitura';
import { avaliarVaga } from '../../dominio/nota';
import type { PrismaClient, Vaga } from '../../gerado/prisma/client';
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
      const nova = {
        ...avaliarVaga({ ...vaga, colada: vaga.fonte === FONTE_MANUAL }, perfil),
        salario: lerSalario(vaga.descricao),
        pais: lerPais(vaga),
      };
      return resumir(vaga) === resumir(nova) ? [] : [prisma.vaga.update({ where: { id: vaga.id }, data: nova })];
    });
    await prisma.$transaction(mudancas);
    return mudancas.length;
  };
}

type Comparavel = Pick<Vaga, 'nota' | 'motivos' | 'avisos' | 'descarte' | 'salario' | 'pais'>;

// O PostgreSQL reordena as chaves do JSON, então os motivos são comparados campo a campo.
function resumir({ nota, motivos, avisos, descarte, salario, pais }: Comparavel): string {
  const textos = esquemaAvaliacao.shape.motivos.parse(motivos).map((m) => [m.pontos, m.texto]);
  return JSON.stringify([nota, textos, avisos, descarte, salario, pais]);
}

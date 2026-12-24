import { conferirGolpe, esquemaAvaliacao, FONTE_ANALISADA } from '@radar/contratos';
import { diasDesde } from '../../dominio/idade';
import { lerPais, lerSalario } from '../../dominio/leitura';
import { avaliarVaga } from '../../dominio/nota';
import { relacionarVagas } from '../../dominio/repetidas';
import type { PrismaClient, Vaga } from '../../gerado/prisma/client';
import type { RepositorioPerfil } from '../perfil/repositorio';
import { FONTE_MANUAL } from '../vagas/fonte-manual';

/** Recalcula o que depende das outras vagas ou do perfil. Devolve quantas mudaram, ou null se não há perfil. */
export type AvaliarVagas = () => Promise<number | null>;

export function criarAvaliarVagas(prisma: PrismaClient, perfis: Pick<RepositorioPerfil, 'ler'>): AvaliarVagas {
  return async () => {
    const perfil = await perfis.ler();
    const vagas = await prisma.vaga.findMany();
    const relacoes = relacionarVagas(vagas);
    const hoje = new Date();

    const mudancas = vagas.flatMap((vaga) => {
      // Colada ou analisada por você: nunca descartada, e a data é a do dia em que entrou.
      const colada = vaga.fonte === FONTE_MANUAL || vaga.fonte === FONTE_ANALISADA;
      const nova = {
        ...(perfil && avaliarVaga(
            {
              ...vaga,
              colada,
              conferirGolpe: conferirGolpe(vaga.fonte),
              idade:
                colada
                  ? null
                  : { dias: diasDesde(vaga.data, hoje), publicada: vaga.publicadaEm !== null },
            },
            perfil,
          )),
        ...relacoes.get(vaga.id),
        salario: lerSalario(vaga.descricao),
        pais: lerPais(vaga),
      };
      const mudou = resumir(vaga) !== resumir({ ...vaga, ...nova });
      return mudou ? [prisma.vaga.update({ where: { id: vaga.id }, data: nova })] : [];
    });
    await prisma.$transaction(mudancas);
    return perfil && mudancas.length;
  };
}

type Comparavel = Pick<
  Vaga,
  'nota' | 'motivos' | 'avisos' | 'descarte' | 'afirmativaParaVoce' | 'plenoPossivel' | 'salario' | 'pais' | 'grupo' | 'repetidaDeId'
>;

// O PostgreSQL reordena as chaves do JSON, então os motivos são comparados campo a campo.
function resumir({ nota, motivos, avisos, descarte, afirmativaParaVoce, plenoPossivel, salario, pais, grupo, repetidaDeId }: Comparavel): string {
  const textos = esquemaAvaliacao.shape.motivos.parse(motivos).map((m) => [m.pontos, m.texto]);
  return JSON.stringify([nota, textos, avisos, descarte, afirmativaParaVoce, plenoPossivel, salario, pais, grupo, repetidaDeId]);
}

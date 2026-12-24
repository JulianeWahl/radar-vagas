import type { VagaColetada } from '../../fontes/fonte';
import type { CanalDiscord, PrismaClient } from '../../gerado/prisma/client';
import { gravarVagasSoltas, type ResumoGravacao } from '../vagas/gravar-soltas';
import { compararIds } from './cliente';

export type LeituraDoCanal = {
  canalId: string;
  nome: string | null;
  fonte: string;
  vagas: VagaColetada[];
  /** O maior id lido, ou null se não veio mensagem nova. */
  ultimaMensagemId: string | null;
  mensagens: number;
  atividade: { mensagens30Dias: number; ultimaMensagemEm: Date | null };
  /** Na releitura, as mensagens já foram contadas antes: os totais "até agora" não somam de novo. */
  releitura?: boolean;
};

export type RepositorioDiscord = {
  ler(canalId: string): Promise<CanalDiscord | null>;
  /** Grava as vagas e avança a última mensagem lida na mesma transação: uma falha não pula mensagem. */
  gravarLeitura(leitura: LeituraDoCanal, agora?: Date): Promise<ResumoGravacao>;
};

export function criarRepositorioDiscord(prisma: PrismaClient): RepositorioDiscord {
  return {
    ler: (canalId) => prisma.canalDiscord.findUnique({ where: { id: canalId } }),

    gravarLeitura({ canalId, nome, fonte, vagas, ultimaMensagemId, mensagens, atividade, releitura = false }, agora = new Date()) {
      return prisma.$transaction(async (tx) => {
        const resumo = await gravarVagasSoltas(tx, fonte, vagas, agora);
        const atual = await tx.canalDiscord.findUnique({ where: { id: canalId }, select: { ultimaMensagemId: true } });
        // Nunca volta: a releitura começa 30 dias atrás, mas não apaga o que já foi lido.
        const avancou = ultimaMensagemId !== null && (!atual?.ultimaMensagemId || compararIds(ultimaMensagemId, atual.ultimaMensagemId) > 0);
        const dados = {
          ...(nome !== null && { nome }),
          ...(avancou && { ultimaMensagemId }),
          lidoEm: agora,
          ...atividade,
        };
        await tx.canalDiscord.upsert({
          where: { id: canalId },
          create: { id: canalId, ...dados, mensagensLidas: mensagens, vagasEncontradas: releitura ? resumo.novas : vagas.length },
          update: {
            ...dados,
            mensagensLidas: { increment: releitura ? 0 : mensagens },
            vagasEncontradas: { increment: releitura ? resumo.novas : vagas.length },
          },
        });
        return resumo;
      });
    },
  };
}

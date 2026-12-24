import type { VagaColetada } from '../../fontes/fonte';
import type { GrupoTelegram, PrismaClient } from '../../gerado/prisma/client';
import { gravarVagasSoltas, type ResumoGravacao } from '../vagas/gravar-soltas';

export type LeituraGravada = {
  grupoId: string;
  fonte: string;
  vagas: VagaColetada[];
  /** O maior id lido, ou null se não veio mensagem nova. */
  ultimaMensagemId: number | null;
  mensagens: number;
  atividade: { mensagens30Dias: number; ultimaMensagemEm: Date | null };
  /** Na releitura, as mensagens já foram contadas antes: os totais "até agora" não somam de novo. */
  releitura?: boolean;
};

export type RepositorioTelegram = {
  listar(): Promise<GrupoTelegram[]>;
  /** Atualiza os nomes. Na primeira vez, já escolhe os grupos com os nomes de TELEGRAM_GRUPOS_INICIAIS. */
  sincronizar(grupos: { id: string; nome: string }[], iniciais: string[]): Promise<void>;
  escolher(ids: string[]): Promise<void>;
  /** Grava as vagas e avança a última mensagem lida na mesma transação: uma falha não pula mensagem. */
  gravarLeitura(leitura: LeituraGravada, agora?: Date): Promise<ResumoGravacao>;
};

const normalizar = (nome: string) => nome.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();

export function criarRepositorioTelegram(prisma: PrismaClient): RepositorioTelegram {
  return {
    listar: () => prisma.grupoTelegram.findMany({ orderBy: [{ escolhido: 'desc' }, { nome: 'asc' }] }),

    sincronizar(grupos, iniciais) {
      return prisma.$transaction(async (tx) => {
        const primeiraVez = (await tx.grupoTelegram.count()) === 0;
        const escolherAgora = new Set(iniciais.map(normalizar));
        for (const { id, nome } of grupos) {
          await tx.grupoTelegram.upsert({
            where: { id },
            create: { id, nome, escolhido: primeiraVez && escolherAgora.has(normalizar(nome)) },
            update: { nome },
          });
        }
        // Grupo de que você saiu some da lista, a não ser que estivesse escolhido: aí fica, e a leitura avisa.
        await tx.grupoTelegram.deleteMany({ where: { id: { notIn: grupos.map((g) => g.id) }, escolhido: false } });
      });
    },

    async escolher(ids) {
      await prisma.$transaction([
        prisma.grupoTelegram.updateMany({ where: { id: { in: ids } }, data: { escolhido: true } }),
        prisma.grupoTelegram.updateMany({ where: { id: { notIn: ids } }, data: { escolhido: false } }),
      ]);
    },

    gravarLeitura({ grupoId, fonte, vagas, ultimaMensagemId, mensagens, atividade, releitura = false }, agora = new Date()) {
      return prisma.$transaction(async (tx) => {
        const resumo = await gravarVagasSoltas(tx, fonte, vagas, agora);
        const atual = await tx.grupoTelegram.findUniqueOrThrow({ where: { id: grupoId }, select: { ultimaMensagemId: true } });
        await tx.grupoTelegram.update({
          where: { id: grupoId },
          data: {
            // Nunca volta: a releitura começa do mais novo, mas um grupo sem mensagem nova não apaga o que já foi lido.
            ...(ultimaMensagemId !== null && ultimaMensagemId > (atual.ultimaMensagemId ?? 0) && { ultimaMensagemId }),
            lidoEm: agora,
            mensagensLidas: { increment: releitura ? 0 : mensagens },
            // Na releitura, só as vagas que entraram agora.
            vagasEncontradas: { increment: releitura ? resumo.novas : vagas.length },
            ...atividade,
          },
        });
        return resumo;
      });
    },
  };
}

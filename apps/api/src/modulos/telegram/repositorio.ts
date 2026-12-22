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

    gravarLeitura({ grupoId, fonte, vagas, ultimaMensagemId, mensagens }, agora = new Date()) {
      return prisma.$transaction(async (tx) => {
        const resumo = await gravarVagasSoltas(tx, fonte, vagas, agora);
        await tx.grupoTelegram.update({
          where: { id: grupoId },
          data: {
            ...(ultimaMensagemId !== null && { ultimaMensagemId }),
            lidoEm: agora,
            mensagensLidas: { increment: mensagens },
            vagasEncontradas: { increment: vagas.length },
          },
        });
        return resumo;
      });
    },
  };
}

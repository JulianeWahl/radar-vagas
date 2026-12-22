import type { NovaRespostaSalva, RespostaSalva } from '@radar/contratos';
import { Prisma, type PrismaClient } from '../../gerado/prisma/client';

export type RepositorioRespostasSalvas = {
  listar(): Promise<RespostaSalva[]>;
  /** A mesma pergunta salva de novo troca o texto, em vez de duplicar. */
  salvar(nova: NovaRespostaSalva): Promise<RespostaSalva>;
  /** Null quando a resposta não existe mais. */
  editar(id: number, texto: string): Promise<RespostaSalva | null>;
  apagar(id: number): Promise<boolean>;
};

type Lida = { id: number; pergunta: string; texto: string; atualizadaEm: Date };
const paraContrato = ({ atualizadaEm, ...r }: Lida): RespostaSalva => ({ ...r, atualizadaEm: atualizadaEm.toISOString() });
const naoExiste = (erro: unknown) => erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === 'P2025';

export function criarRepositorioRespostasSalvas(prisma: PrismaClient): RepositorioRespostasSalvas {
  return {
    async listar() {
      return (await prisma.respostaSalva.findMany({ orderBy: { pergunta: 'asc' } })).map(paraContrato);
    },
    async salvar({ pergunta, texto }) {
      return paraContrato(
        await prisma.respostaSalva.upsert({ where: { pergunta }, create: { pergunta, texto }, update: { texto } }),
      );
    },
    async editar(id, texto) {
      try {
        return paraContrato(await prisma.respostaSalva.update({ where: { id }, data: { texto } }));
      } catch (erro) {
        if (naoExiste(erro)) return null;
        throw erro;
      }
    },
    async apagar(id) {
      try {
        await prisma.respostaSalva.delete({ where: { id } });
        return true;
      } catch (erro) {
        if (naoExiste(erro)) return false;
        throw erro;
      }
    },
  };
}

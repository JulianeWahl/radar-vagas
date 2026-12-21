import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Curriculo as CurriculoContrato, EnvioCurriculo, IdiomaTexto } from '@radar/contratos';
import { detectarFormato } from '../../dominio/curriculo';
import { limparTexto } from '../../dominio/texto';
import type { Curriculo } from '../../gerado/prisma/client';
import { ErroApi } from '../../infra/erros';
import type { RepositorioCurriculos } from './repositorio';

export type ServicoCurriculos = {
  listar(): Promise<CurriculoContrato[]>;
  maisRecente(idioma: IdiomaTexto): Promise<CurriculoContrato | null>;
  buscar(id: number): Promise<CurriculoContrato | null>;
  enviar(envio: EnvioCurriculo, conteudo: Buffer): Promise<CurriculoContrato>;
  baixar(id: number): Promise<{ nome: string; conteudo: Buffer }>;
  apagar(id: number): Promise<CurriculoContrato>;
};

export function criarServicoCurriculos(repositorio: RepositorioCurriculos, pasta: string): ServicoCurriculos {
  async function exigir(id: number): Promise<Curriculo> {
    const curriculo = await repositorio.buscar(id);
    if (!curriculo) throw new ErroApi(404, 'CURRICULO_NAO_ENCONTRADO', 'Esse currículo não existe mais.');
    return curriculo;
  }

  return {
    listar: async () => (await repositorio.listar()).map(paraContrato),

    async maisRecente(idioma) {
      const [curriculo] = await repositorio.listar(idioma);
      return curriculo ? paraContrato(curriculo) : null;
    },

    async buscar(id) {
      const curriculo = await repositorio.buscar(id);
      return curriculo ? paraContrato(curriculo) : null;
    },

    async enviar({ nome, idioma }, conteudo) {
      const formato = detectarFormato(conteudo);
      if (!formato) {
        throw new ErroApi(400, 'FORMATO_NAO_ACEITO', 'O conteúdo do arquivo não é um PDF nem um DOCX.');
      }
      // O nome enviado nunca vira caminho: "../../.env" não pode sair da pasta.
      const arquivo = `${randomUUID()}.${formato}`;
      const caminho = join(pasta, arquivo);
      await mkdir(pasta, { recursive: true });
      await writeFile(caminho, conteudo, { flag: 'wx' });
      try {
        const criado = await repositorio.criar({
          nome: `${limparTexto(nome).replace(/\.(pdf|docx)$/i, '')}.${formato}`,
          idioma,
          formato,
          arquivo,
          hash: createHash('sha256').update(conteudo).digest('hex'),
          tamanho: conteudo.length,
        });
        if (!criado) throw new ErroApi(409, 'CURRICULO_REPETIDO', 'Você já enviou este mesmo arquivo.');
        return paraContrato(criado);
      } catch (erro) {
        // Sem registro no banco, o arquivo ficaria perdido na pasta.
        await rm(caminho, { force: true });
        throw erro;
      }
    },

    async baixar(id) {
      const { nome, arquivo } = await exigir(id);
      try {
        return { nome, conteudo: await readFile(join(pasta, arquivo)) };
      } catch (erro) {
        if (erro instanceof Error && 'code' in erro && erro.code === 'ENOENT') {
          throw new ErroApi(404, 'ARQUIVO_NAO_ENCONTRADO', 'O arquivo deste currículo não está mais na pasta dados/curriculos.');
        }
        throw erro;
      }
    },

    async apagar(id) {
      const curriculo = await exigir(id);
      if (!(await repositorio.apagar(id))) {
        throw new ErroApi(409, 'CURRICULO_EM_USO', 'Este currículo foi usado em uma candidatura e fica guardado como registro.');
      }
      await rm(join(pasta, curriculo.arquivo), { force: true });
      return paraContrato(curriculo);
    },
  };
}

function paraContrato({ id, nome, idioma, formato, hash, tamanho, enviadoEm }: Curriculo): CurriculoContrato {
  return { id, nome, idioma, formato, hash, tamanho, enviadoEm: enviadoEm.toISOString() };
}

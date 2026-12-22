import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import type {
  EstadoSincronizacao,
  PedidoDeExportacao,
  PedidoDeImportacao,
  ResultadoDeExportacao,
  ResultadoDeImportacao,
} from '@radar/contratos';
import { ErroApi } from '../../infra/erros';
import type { BancoDaSincronizacao } from './banco';
import { SenhaOuPacoteInvalido } from './cripto';
import type { ArquivoDeEstado, EstadoLocal } from './estado';
import {
  ARQUIVO_EMPRESAS,
  FORMATO,
  PacoteCorrompido,
  desempacotar,
  empacotar,
  type ArquivoDoPacote,
  type ConteudoDoPacote,
} from './pacote';

export const EXTENSAO = '.radar';
const UM_DIA = 24 * 60 * 60 * 1000;
const BACKUPS_GUARDADOS = 10;

export type ServicoSincronizacao = {
  estado(): Promise<EstadoSincronizacao>;
  exportar(pedido: PedidoDeExportacao): Promise<ResultadoDeExportacao>;
  importar(pedido: PedidoDeImportacao): Promise<ResultadoDeImportacao>;
};

export type OpcoesSincronizacao = {
  banco: BancoDaSincronizacao;
  arquivoDeEstado: ArquivoDeEstado;
  pastaDados: string;
  /** PASTA_SINCRONIZACAO, como uma pasta do Google Drive. Null quando não foi configurada. */
  pasta: string | null;
  agora?: () => Date;
};

// Até os segundos: duas exportações no mesmo minuto, ou dois backups, não gravam uma por cima da outra.
const dataLocal = (data: Date) => {
  const dois = (n: number) => String(n).padStart(2, '0');
  return `${data.getFullYear()}-${dois(data.getMonth() + 1)}-${dois(data.getDate())}-${dois(data.getHours())}h${dois(data.getMinutes())}m${dois(data.getSeconds())}s`;
};
const formatarData = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export function criarServicoSincronizacao({
  banco,
  arquivoDeEstado,
  pastaDados,
  pasta,
  agora = () => new Date(),
}: OpcoesSincronizacao): ServicoSincronizacao {
  const pastaCurriculos = join(pastaDados, 'curriculos');
  const pastaBackups = join(pastaDados, 'backups');
  let ocupado = false;

  async function lerSeExistir(caminho: string): Promise<Buffer | null> {
    try {
      return await readFile(caminho);
    } catch (erro) {
      if (erro instanceof Error && 'code' in erro && erro.code === 'ENOENT') return null;
      throw erro;
    }
  }

  async function impressaoAtual() {
    const empresas = await lerSeExistir(join(pastaDados, ARQUIVO_EMPRESAS));
    return banco.impressao(empresas ? createHash('sha256').update(empresas).digest('hex') : '');
  }

  async function montar(): Promise<ConteudoDoPacote> {
    const arquivos: ArquivoDoPacote[] = [];
    for (const nome of await banco.arquivosDeCurriculo()) {
      const conteudo = await lerSeExistir(join(pastaCurriculos, nome));
      if (!conteudo)
        throw new ErroApi(
          409,
          'CURRICULO_SUMIU',
          `O currículo ${nome} sumiu de dados/curriculos. Apague-o na tela Perfil e envie de novo.`,
        );
      arquivos.push({ caminho: `curriculos/${nome}`, conteudo });
    }
    const empresas = await lerSeExistir(join(pastaDados, ARQUIVO_EMPRESAS));
    if (empresas) arquivos.push({ caminho: ARQUIVO_EMPRESAS, conteudo: empresas });
    return {
      formato: FORMATO,
      exportadoEm: agora().toISOString(),
      migracoes: await banco.migracoes(),
      impressao: (await impressaoAtual()).hash,
      tabelas: await banco.ler(),
      arquivos,
    };
  }

  async function pacoteMaisRecente(): Promise<{ arquivo: string; caminho: string; modificadoEm: Date } | null> {
    if (!pasta) return null;
    let nomes: string[];
    try {
      nomes = await readdir(pasta);
    } catch (erro) {
      if (erro instanceof Error && 'code' in erro && erro.code === 'ENOENT') return null;
      throw erro;
    }
    let maisNovo: { arquivo: string; caminho: string; modificadoEm: Date } | null = null;
    for (const arquivo of nomes.filter((nome) => nome.endsWith(EXTENSAO))) {
      const caminho = join(pasta, arquivo);
      const { mtime } = await stat(caminho);
      if (!maisNovo || mtime > maisNovo.modificadoEm) maisNovo = { arquivo, caminho, modificadoEm: mtime };
    }
    return maisNovo;
  }

  async function estado(local?: EstadoLocal): Promise<EstadoSincronizacao> {
    const { ultimaExportacao, ultimaImportacao, base } = local ?? (await arquivoDeEstado.ler());
    const atual = await impressaoAtual();
    const mudancasNaoExportadas = base ? atual.hash !== base.impressao : !atual.vazia;
    const recente = await pacoteMaisRecente();
    return {
      pasta,
      ultimaExportacao,
      ultimaImportacao,
      mudancasNaoExportadas,
      // Sem nenhuma sincronização ainda, o cartão na tela Sistema basta: o aviso no topo seria para sempre.
      avisar: mudancasNaoExportadas && base !== null && agora().getTime() - new Date(base.em).getTime() > UM_DIA,
      pacoteMaisRecente: recente && { arquivo: recente.arquivo, modificadoEm: recente.modificadoEm.toISOString() },
    };
  }

  async function umDeCadaVez<T>(fazer: () => Promise<T>): Promise<T> {
    if (ocupado)
      throw new ErroApi(409, 'SINCRONIZACAO_EM_ANDAMENTO', 'Já há uma exportação ou importação em andamento. Espere ela terminar.');
    ocupado = true;
    try {
      return await fazer();
    } finally {
      ocupado = false;
    }
  }

  async function guardarBackup(conteudo: ConteudoDoPacote, senha: string): Promise<string> {
    await mkdir(pastaBackups, { recursive: true });
    const arquivo = `antes-de-importar-${dataLocal(agora())}${EXTENSAO}`;
    await writeFile(join(pastaBackups, arquivo), await empacotar(conteudo, senha));
    // Só os mais novos: cada backup tem os currículos inteiros.
    const antigos = (await readdir(pastaBackups))
      .filter((nome) => nome.startsWith('antes-de-importar-') && nome.endsWith(EXTENSAO))
      .sort()
      .reverse();
    for (const nome of antigos.slice(BACKUPS_GUARDADOS)) await rm(join(pastaBackups, nome));
    return `dados/backups/${arquivo}`;
  }

  return {
    estado: () => estado(),

    exportar: ({ senha, salvarNaPasta }) =>
      umDeCadaVez(async () => {
        if (salvarNaPasta && !pasta) {
          throw new ErroApi(409, 'SEM_PASTA', 'Configure PASTA_SINCRONIZACAO no .env, ou baixe o pacote pelo navegador.');
        }
        const conteudo = await montar();
        const pacote = await empacotar(conteudo, senha);
        const arquivo = `radar-${dataLocal(new Date(conteudo.exportadoEm))}${EXTENSAO}`;
        let caminho: string | null = null;
        if (salvarNaPasta && pasta) {
          caminho = join(pasta, arquivo);
          try {
            await writeFile(caminho, pacote);
          } catch (erro) {
            if (erro instanceof Error && 'code' in erro && erro.code === 'ENOENT') {
              throw new ErroApi(
                409,
                'PASTA_NAO_EXISTE',
                `A pasta ${pasta} não existe. Crie a pasta ou corrija PASTA_SINCRONIZACAO no .env.`,
              );
            }
            throw erro;
          }
        }
        const local: EstadoLocal = {
          ...(await arquivoDeEstado.ler()),
          ultimaExportacao: { em: conteudo.exportadoEm, arquivo },
          base: { impressao: conteudo.impressao, em: conteudo.exportadoEm },
        };
        await arquivoDeEstado.gravar(local);
        return { arquivo, caminho, conteudo: caminho ? null : pacote.toString('base64'), estado: await estado(local) };
      }),

    importar: ({ senha, substituir, origem }) =>
      umDeCadaVez(async () => {
        let bytes: Buffer;
        let arquivo: string;
        if (origem.tipo === 'pasta') {
          const recente = await pacoteMaisRecente();
          if (!recente)
            throw new ErroApi(
              404,
              'SEM_PACOTE',
              pasta ? `Não há nenhum pacote ${EXTENSAO} em ${pasta}.` : 'Configure PASTA_SINCRONIZACAO no .env.',
            );
          bytes = await readFile(recente.caminho);
          arquivo = recente.arquivo;
        } else {
          bytes = Buffer.from(origem.conteudo, 'base64');
          arquivo = basename(origem.nome);
        }

        let pacote: ConteudoDoPacote;
        try {
          pacote = await desempacotar(bytes, senha);
        } catch (erro) {
          if (erro instanceof SenhaOuPacoteInvalido || erro instanceof PacoteCorrompido)
            throw new ErroApi(400, 'PACOTE_INVALIDO', erro.message);
          throw erro;
        }

        const migracoes = await banco.migracoes();
        if (pacote.migracoes.join('\n') !== migracoes.join('\n')) {
          throw new ErroApi(
            409,
            'VERSAO_DIFERENTE',
            'O pacote é de outra versão do radar. Atualize os dois computadores (git pull e npm run dev) e exporte de novo.',
          );
        }
        const tabelas = await banco.tabelas();
        if (Object.keys(pacote.tabelas).sort().join('\n') !== tabelas.join('\n')) {
          throw new ErroApi(
            409,
            'VERSAO_DIFERENTE',
            'As tabelas do pacote não batem com as deste banco. Atualize os dois computadores e exporte de novo.',
          );
        }

        const local = await arquivoDeEstado.ler();
        const atual = await impressaoAtual();
        const marcar = async (): Promise<EstadoLocal> => {
          const agoraIso = agora().toISOString();
          const novo: EstadoLocal = {
            ...local,
            ultimaImportacao: { em: agoraIso, arquivo },
            base: { impressao: (await impressaoAtual()).hash, em: agoraIso },
          };
          await arquivoDeEstado.gravar(novo);
          return novo;
        };

        if (atual.hash === pacote.impressao) {
          return { arquivo, exportadoEm: pacote.exportadoEm, backup: null, jaEstavaIgual: true, estado: await estado(await marcar()) };
        }

        if (!substituir) {
          const exportadoEm = formatarData(pacote.exportadoEm);
          if (!local.base && !atual.vazia) {
            throw new ErroApi(
              409,
              'MUDANCAS_LOCAIS',
              `Este computador já tem dados seus e nunca foi sincronizado. Importar trocaria tudo pelo pacote de ${exportadoEm}. ` +
                'Se os dados daqui não importam, marque "Descartar as mudanças deste computador". Um backup é feito antes.',
            );
          }
          if (local.base && atual.hash !== local.base.impressao) {
            const quando = formatarData(local.base.em);
            const qual =
              new Date(pacote.exportadoEm) > new Date(local.base.em)
                ? `Os dois mudaram: este computador desde ${quando}, e o pacote foi exportado depois, em ${exportadoEm}.`
                : `Este computador é o mais novo: mudou desde ${quando}, e o pacote é de antes, de ${exportadoEm}.`;
            throw new ErroApi(
              409,
              'MUDANCAS_LOCAIS',
              `${qual} Importar perderia as mudanças daqui. Exporte deste computador primeiro, ou marque "Descartar as mudanças deste computador". Um backup é feito antes.`,
            );
          }
          if (local.base && new Date(pacote.exportadoEm) < new Date(local.base.em)) {
            throw new ErroApi(
              409,
              'PACOTE_ANTIGO',
              `O pacote é de ${exportadoEm}, mais antigo que a última sincronização deste computador (${formatarData(local.base.em)}). ` +
                'Confira se escolheu o arquivo certo, ou marque "Descartar as mudanças deste computador".',
            );
          }
        }

        const backup = await guardarBackup(await montar(), senha);
        const antigos = await banco.arquivosDeCurriculo();

        // Os arquivos novos primeiro: se o banco falhar, sobram só arquivos a mais, sem nada apagado.
        await mkdir(pastaCurriculos, { recursive: true });
        for (const { caminho, conteudo } of pacote.arquivos) {
          if (caminho !== ARQUIVO_EMPRESAS) await writeFile(join(pastaDados, caminho), conteudo);
        }
        await banco.substituir(pacote.tabelas);

        const novos = new Set(pacote.arquivos.map((a) => a.caminho));
        // Só os currículos que o banco de antes usava, e que estão no backup. Outros arquivos da pasta ficam.
        for (const nome of antigos) if (!novos.has(`curriculos/${nome}`)) await rm(join(pastaCurriculos, nome), { force: true });
        const empresas = pacote.arquivos.find((a) => a.caminho === ARQUIVO_EMPRESAS);
        if (empresas) await writeFile(join(pastaDados, ARQUIVO_EMPRESAS), empresas.conteudo);
        else await rm(join(pastaDados, ARQUIVO_EMPRESAS), { force: true });

        return { arquivo, exportadoEm: pacote.exportadoEm, backup, jaEstavaIgual: false, estado: await estado(await marcar()) };
      }),
  };
}

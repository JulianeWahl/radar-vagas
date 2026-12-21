import { readFile, rename, writeFile } from 'node:fs/promises';
import { chaveDaEmpresa, esquemaEmpresas, type Empresa } from '@radar/contratos';
import { ErroApi } from '../../infra/erros';

export type ArquivoEmpresas = {
  /** Lê o arquivo a cada pedido: uma edição vale sem reiniciar a API. */
  ler(): Promise<Empresa[]>;
  /** Acrescenta no fim da lista. Se o nome já estiver lá, devolve a que existe e não grava nada. */
  acrescentar(empresa: Empresa): Promise<{ empresa: Empresa; nova: boolean }>;
};

/** Uma empresa por linha, como o arquivo é escrito à mão: acrescentar uma muda só uma linha no Git. */
export function formatarEmpresas(lista: Empresa[]): string {
  const linhas = lista.map(
    (empresa) => `  { ${Object.entries(empresa)
      .map(([campo, valor]) => `${JSON.stringify(campo)}: ${JSON.stringify(valor)}`)
      .join(', ')} }`,
  );
  return `[\n${linhas.join(',\n')}\n]\n`;
}

export function criarArquivoEmpresas(caminho: string): ArquivoEmpresas {
  async function ler(): Promise<Empresa[]> {
    let conteudo: unknown;
    try {
      conteudo = JSON.parse(await readFile(caminho, 'utf8'));
    } catch (erro) {
      const motivo = erro instanceof SyntaxError ? 'não é um JSON válido' : 'não pôde ser lido';
      throw new ErroApi(500, 'EMPRESAS_INVALIDAS', `O arquivo empresas.json ${motivo}.`);
    }
    const lido = esquemaEmpresas.safeParse(conteudo);
    if (!lido.success) {
      const [problema] = lido.error.issues;
      const onde = problema ? `${problema.path.map((p) => (typeof p === 'number' ? p + 1 : String(p))).join(', campo ')}` : '';
      throw new ErroApi(500, 'EMPRESAS_INVALIDAS', `O arquivo empresas.json tem um erro no item ${onde}: ${problema?.message ?? ''}`);
    }
    return lido.data;
  }

  // Dois cliques seguidos não podem ler a mesma lista e gravar um por cima do outro: cada gravação espera a anterior.
  let fila: Promise<unknown> = Promise.resolve();

  async function acrescentarAgora(nova: Empresa) {
    const lista = await ler();
    const existente = lista.find((e) => chaveDaEmpresa(e.empresa) === chaveDaEmpresa(nova.empresa));
    if (existente) return { empresa: existente, nova: false };
    // Grava num arquivo ao lado e troca de nome: se a gravação falhar no meio, a lista antiga continua inteira.
    const temporario = `${caminho}.gravando`;
    await writeFile(temporario, formatarEmpresas([...lista, nova]));
    await rename(temporario, caminho);
    return { empresa: nova, nova: true };
  }

  return {
    ler,
    acrescentar(nova) {
      const resultado = fila.then(() => acrescentarAgora(nova));
      // A fila só precisa saber que terminou; o erro continua chegando a quem chamou, por resultado.
      fila = resultado.catch(() => undefined);
      return resultado;
    },
  };
}

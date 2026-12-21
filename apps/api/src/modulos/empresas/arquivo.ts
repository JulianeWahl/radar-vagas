import { readFile } from 'node:fs/promises';
import { esquemaEmpresas, type Empresa } from '@radar/contratos';
import { ErroApi } from '../../infra/erros';

export type LerEmpresas = () => Promise<Empresa[]>;

/** Lê o arquivo a cada pedido: uma edição vale sem reiniciar a API. */
export function criarLerEmpresas(caminho: string): LerEmpresas {
  return async () => {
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
  };
}

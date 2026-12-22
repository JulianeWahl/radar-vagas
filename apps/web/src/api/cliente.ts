import { esquemaErro } from '@radar/contratos';
import type { z } from 'zod';

export class ErroDaApi extends Error {
  constructor(
    mensagem: string,
    readonly campos: Record<string, string[]> = {},
    /** O código da API, como MUDANCAS_LOCAIS. Vazio quando a API nem respondeu. */
    readonly codigo = '',
  ) {
    super(mensagem);
  }
}

type Metodo = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export async function chamar<T>(
  metodo: Metodo,
  caminho: string,
  esquema: z.ZodType<T>,
  corpo: unknown = {},
): Promise<T> {
  // Na demonstração, quem responde é o servidor na memória da página. A comparação fica aqui, escrita por extenso,
  // para o Vite apagar o trecho e o servidor da demonstração no build normal.
  if (import.meta.env.MODE === 'demo') {
    const { ErroDemo, responder } = await import('../demo/servidor');
    try {
      return esquema.parse(responder(metodo, caminho, corpo instanceof Blob ? null : corpo));
    } catch (erro) {
      if (erro instanceof ErroDemo) throw new ErroDaApi(erro.message, erro.campos, erro.codigo);
      throw erro;
    }
  }

  // Um arquivo vai como está; o resto vai como JSON.
  const ehArquivo = corpo instanceof Blob;
  let resposta: Response;
  let dados: unknown;
  try {
    resposta = await fetch(caminho, {
      method: metodo,
      ...(metodo !== 'GET' && {
        headers: { 'Content-Type': ehArquivo ? 'application/octet-stream' : 'application/json' },
        body: ehArquivo ? corpo : JSON.stringify(corpo),
      }),
      signal: AbortSignal.timeout(60_000),
    });
    dados = await resposta.json();
  } catch (causa) {
    console.error(causa);
    throw new ErroDaApi('A API não respondeu. Confira o terminal do npm run dev e tente de novo.');
  }
  if (resposta.ok) return esquema.parse(dados);

  const erro = esquemaErro.safeParse(dados);
  if (!erro.success) throw new ErroDaApi(`A API respondeu com o status ${resposta.status}.`);
  throw new ErroDaApi(erro.data.erro.mensagem, erro.data.erro.campos, erro.data.erro.codigo);
}

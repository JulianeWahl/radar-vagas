import { esquemaErro } from '@radar/contratos';
import type { z } from 'zod';

export class ErroDaApi extends Error {
  constructor(
    mensagem: string,
    readonly campos: Record<string, string[]> = {},
  ) {
    super(mensagem);
  }
}

export async function enviar<T>(caminho: string, corpo: unknown, esquema: z.ZodType<T>): Promise<T> {
  let resposta: Response;
  let dados: unknown;
  try {
    resposta = await fetch(caminho, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(corpo),
      signal: AbortSignal.timeout(20_000),
    });
    dados = await resposta.json();
  } catch (causa) {
    console.error(causa);
    throw new ErroDaApi('A API não respondeu. Confira o terminal do npm run dev e tente de novo.');
  }
  if (resposta.ok) return esquema.parse(dados);

  const erro = esquemaErro.safeParse(dados);
  if (!erro.success) throw new ErroDaApi(`A API respondeu com o status ${resposta.status}.`);
  throw new ErroDaApi(erro.data.erro.mensagem, erro.data.erro.campos);
}

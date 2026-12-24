import type { z } from 'zod';

export type TipoErroFonte = 'rede' | 'tempo' | 'limite' | '4xx' | '5xx' | 'formato';

export class ErroFonte extends Error {
  constructor(
    readonly tipo: TipoErroFonte,
    mensagem: string,
    causa?: unknown,
    /** Status HTTP, quando a fonte chegou a responder. */
    readonly status?: number,
  ) {
    super(mensagem, { cause: causa });
  }
}

type Opcoes = {
  cabecalhos?: Record<string, string>;
  tempoLimiteMs?: number;
  /** Envia um POST com o formulário no corpo, como pede o servidor de login do Google. */
  formulario?: URLSearchParams;
};

export async function buscarJson<T>(url: string, esquema: z.ZodType<T>, opcoes: Opcoes = {}): Promise<T> {
  const texto = await buscarTexto(url, opcoes);
  let json: unknown;
  try {
    json = JSON.parse(texto);
  } catch (erro) {
    throw new ErroFonte('formato', 'A fonte não respondeu em JSON.', erro);
  }
  const resultado = esquema.safeParse(json);
  if (!resultado.success) {
    throw new ErroFonte('formato', 'A fonte mudou o formato dos dados.', resultado.error);
  }
  return resultado.data;
}

/** Busca o corpo como texto, para fontes que não respondem em JSON (RSS, por exemplo). */
export async function buscarTexto(url: string, opcoes: Opcoes = {}): Promise<string> {
  let resposta: Response;
  let texto: string;
  try {
    resposta = await fetch(url, {
      headers: opcoes.cabecalhos ?? {},
      ...(opcoes.formulario && { method: 'POST', body: opcoes.formulario }),
      signal: AbortSignal.timeout(opcoes.tempoLimiteMs ?? 15_000),
    });
    texto = await resposta.text();
  } catch (erro) {
    if (erro instanceof DOMException && erro.name === 'TimeoutError') {
      throw new ErroFonte('tempo', 'A fonte demorou demais para responder.', erro);
    }
    throw new ErroFonte('rede', 'Não foi possível conectar à fonte. Confira sua internet.', erro);
  }

  if (!resposta.ok) throw erroDeStatus(resposta);
  return texto;
}

function erroDeStatus({ status, headers }: Response): ErroFonte {
  // O GitHub usa 403 ou 429 quando o limite por hora acaba.
  if (status === 429 || (status === 403 && headers.get('x-ratelimit-remaining') === '0')) {
    const volta = Number(headers.get('x-ratelimit-reset'));
    const quando = volta ? ` Tente depois de ${new Date(volta * 1000).toLocaleTimeString('pt-BR')}.` : '';
    return new ErroFonte('limite', `O limite de consultas da fonte acabou.${quando}`, undefined, status);
  }
  if (status >= 500) return new ErroFonte('5xx', `A fonte está com problemas (status ${status}).`, undefined, status);
  return new ErroFonte('4xx', `A fonte recusou a consulta (status ${status}).`, undefined, status);
}

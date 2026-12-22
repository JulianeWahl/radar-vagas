import {
  esquemaBuscaDaExtensao,
  esquemaCandidatura,
  esquemaCandidaturasRecentes,
  esquemaErro,
  esquemaRespostaSalva,
  TAMANHO_MAXIMO_CURRICULO,
  type BuscaDaExtensao,
  type CampoPreenchido,
  type CandidaturasRecentes,
  type NovaRespostaSalva,
  type PedidoDaExtensao,
  type Preenchimento,
} from '@radar/contratos';
import { lerPorta } from './configuracoes';

const TEMPO_MAXIMO = 8000;

export class ErroDoRadar extends Error {}

/** O arquivo do currículo, em base64 para passar à página pelo Chrome. */
export type ArquivoDoCurriculo = { nome: string; tipo: string; base64: string };

const TIPOS: Record<Preenchimento['curriculo']['formato'], string> = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

// O único lugar que faz pedidos: sempre para a API local, com tempo máximo e os erros separados.
async function pedir(caminho: string, opcoes: RequestInit = {}): Promise<Response> {
  const porta = await lerPorta();
  let resposta: Response;
  try {
    resposta = await fetch(`http://127.0.0.1:${porta}${caminho}`, { ...opcoes, signal: AbortSignal.timeout(TEMPO_MAXIMO) });
  } catch (erro) {
    if (erro instanceof DOMException && erro.name === 'TimeoutError') {
      throw new ErroDoRadar('O radar demorou demais para responder. Tente de novo em instantes.');
    }
    throw new ErroDoRadar(
      `Não achei o radar em 127.0.0.1:${porta}. Abra o radar pelo iniciar-radar.bat e tente de novo. Se você mudou a porta da API, ajuste nas configurações da extensão.`,
    );
  }
  if (resposta.status >= 500) {
    throw new ErroDoRadar('O radar teve um erro. Veja a janela do radar e tente de novo.');
  }
  if (!resposta.ok) {
    const erro = esquemaErro.safeParse(await resposta.json().catch(() => null));
    throw new ErroDoRadar(erro.success ? erro.data.erro.mensagem : `O radar recusou o pedido (erro ${resposta.status}).`);
  }
  return resposta;
}

export async function enviarJson(caminho: string, metodo: 'POST' | 'PATCH' | 'DELETE', corpo: unknown): Promise<unknown> {
  const resposta = await pedir(caminho, {
    method: metodo,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(corpo),
  });
  return resposta.json().catch(() => null);
}

export const VERSAO_DIFERENTE = 'A resposta do radar veio diferente do esperado. Atualize a extensão e o radar para a mesma versão.';

/** A página da vaga nunca vê estes dados antes do seu clique. */
export async function buscarPreenchimento(pedido: PedidoDaExtensao): Promise<BuscaDaExtensao> {
  const busca = esquemaBuscaDaExtensao.safeParse(await enviarJson('/api/extensao/preenchimento', 'POST', pedido));
  if (!busca.success) throw new ErroDoRadar(VERSAO_DIFERENTE);
  return busca.data;
}

export async function baixarCurriculo({ id, nome, formato }: Preenchimento['curriculo']): Promise<ArquivoDoCurriculo> {
  const resposta = await pedir(`/api/curriculos/${id}/arquivo`);
  const bytes = new Uint8Array(await resposta.arrayBuffer());
  if (bytes.length === 0 || bytes.length > TAMANHO_MAXIMO_CURRICULO) {
    throw new ErroDoRadar('O arquivo do currículo veio vazio ou grande demais.');
  }
  return { nome, tipo: TIPOS[formato], base64: paraBase64(bytes) };
}

// Em partes: String.fromCharCode com milhões de argumentos estoura a pilha.
function paraBase64(bytes: Uint8Array): string {
  let texto = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    texto += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(texto);
}

/** Guarda no radar a resposta para a pergunta; nas próximas vagas, ela é preenchida sozinha. */
export async function salvarResposta(nova: NovaRespostaSalva): Promise<void> {
  if (!esquemaRespostaSalva.safeParse(await enviarJson('/api/respostas-salvas', 'POST', nova)).success) {
    throw new ErroDoRadar(VERSAO_DIFERENTE);
  }
}

/** Para avisar, antes do Enviei, se já houve envio para a mesma empresa. */
export async function buscarRecentes(vagaId: number): Promise<CandidaturasRecentes> {
  const lida = esquemaCandidaturasRecentes.safeParse(await (await pedir(`/api/vagas/${vagaId}/candidaturas-recentes`)).json());
  if (!lida.success) throw new ErroDoRadar(VERSAO_DIFERENTE);
  return lida.data;
}

export async function registrarEnvio(candidaturaId: number, campos: CampoPreenchido[]): Promise<void> {
  const lida = esquemaCandidatura.safeParse(await enviarJson(`/api/candidaturas/${candidaturaId}/enviei`, 'POST', { campos }));
  if (!lida.success) throw new ErroDoRadar(VERSAO_DIFERENTE);
}

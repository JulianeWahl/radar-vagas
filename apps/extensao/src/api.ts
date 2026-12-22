import { esquemaBuscaDaExtensao, esquemaErro, type BuscaDaExtensao, type PedidoDaExtensao } from '@radar/contratos';
import { lerPorta } from './configuracoes';

const TEMPO_MAXIMO = 8000;

export class ErroDoRadar extends Error {}

/** Só fala com a API local. A página da vaga nunca vê estes dados antes de você clicar. */
export async function buscarPreenchimento(pedido: PedidoDaExtensao): Promise<BuscaDaExtensao> {
  const porta = await lerPorta();
  let resposta: Response;
  try {
    resposta = await fetch(`http://127.0.0.1:${porta}/api/extensao/preenchimento`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(pedido),
      signal: AbortSignal.timeout(TEMPO_MAXIMO),
    });
  } catch (erro) {
    if (erro instanceof DOMException && erro.name === 'TimeoutError') {
      throw new ErroDoRadar('O radar demorou demais para responder. Tente de novo em instantes.');
    }
    throw new ErroDoRadar(
      `Não achei o radar em 127.0.0.1:${porta}. Abra o radar pelo iniciar-radar.bat e tente de novo. Se você mudou a porta da API, ajuste nas configurações da extensão.`,
    );
  }
  if (resposta.status >= 500) {
    throw new ErroDoRadar('O radar teve um erro ao buscar a candidatura. Veja a janela do radar e tente de novo.');
  }
  const corpo: unknown = await resposta.json().catch(() => null);
  if (!resposta.ok) {
    const erro = esquemaErro.safeParse(corpo);
    throw new ErroDoRadar(erro.success ? erro.data.erro.mensagem : `O radar recusou o pedido (erro ${resposta.status}).`);
  }
  const busca = esquemaBuscaDaExtensao.safeParse(corpo);
  if (!busca.success) {
    throw new ErroDoRadar('A resposta do radar veio diferente do esperado. Atualize a extensão e o radar para a mesma versão.');
  }
  return busca.data;
}

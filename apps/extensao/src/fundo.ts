import { esquemaEnvioPelaExtensao, type CampoPreenchido, type Preenchimento } from '@radar/contratos';
import { baixarCurriculo, buscarPreenchimento, ErroDoRadar, registrarEnvio } from './api';
import { chaveDaAba, esquemaEstado, esquemaMensagem, esquemaResultado, type Estado } from './estado';
import type { ArquivoParaAnexar } from './preencher';
import { lerGupyLigada } from './configuracoes';
import { bloqueioDoSite } from './sites';

/*
 * Service worker da extensão. Tudo começa no clique no ícone: só ele dá a permissão activeTab, que vale para
 * esta aba até ela mudar de site ou fechar. Sem clique, a extensão não lê nem preenche página nenhuma.
 */

chrome.action.onClicked.addListener((aba) => {
  if (aba.id === undefined) return;
  const id = aba.id;
  // O painel abre ainda dentro do clique: o Chrome só deixa abrir em resposta a um gesto seu.
  chrome.sidePanel.setOptions({ tabId: id, path: `painel.html?aba=${id}`, enabled: true }).catch(registrar);
  chrome.sidePanel.open({ tabId: id }).catch(registrar);
  preencherAba(id, aba.url).catch(registrar);
});

// Os botões do painel pedem para repetir na mesma aba, enquanto a permissão do clique ainda vale.
chrome.runtime.onMessage.addListener((mensagem: unknown, remetente) => {
  if (remetente.id !== chrome.runtime.id) return;
  const pedido = esquemaMensagem.safeParse(mensagem);
  if (!pedido.success) return;
  const { aba } = pedido.data;
  if (pedido.data.tipo === 'enviei') {
    registrarEnvioDaAba(aba, pedido.data.candidaturaId).catch(registrar);
    return;
  }
  const { candidaturaId } = pedido.data;
  chrome.tabs
    .get(aba)
    .then((lida) => preencherAba(aba, lida.url, candidaturaId))
    .catch(registrar);
});

chrome.tabs.onRemoved.addListener((aba) => {
  chrome.storage.session.remove(chaveDaAba(aba)).catch(registrar);
});

const PERDEU_PERMISSAO = 'A página mudou desde o seu clique. Clique no ícone do radar de novo para preencher esta página.';

async function preencherAba(aba: number, url: string | undefined, candidaturaId?: number): Promise<void> {
  await gravar(aba, { tipo: 'carregando' });
  // Sem a permissão do clique, o Chrome não conta o endereço da aba.
  if (url === undefined) {
    await gravar(aba, { tipo: 'aviso', mensagem: PERDEU_PERMISSAO });
    return;
  }
  const bloqueio = bloqueioDoSite(url, { gupyLigada: await lerGupyLigada() });
  if (bloqueio) {
    await gravar(aba, { tipo: 'aviso', mensagem: bloqueio });
    return;
  }

  let busca;
  try {
    busca = await buscarPreenchimento(candidaturaId === undefined ? { url } : { url, candidaturaId });
  } catch (erro) {
    if (!(erro instanceof ErroDoRadar)) registrar(erro);
    const mensagem = erro instanceof ErroDoRadar ? erro.message : 'Algo deu errado ao falar com o radar.';
    await gravar(aba, { tipo: 'erro', mensagem });
    return;
  }
  const { preenchimento, faltaEnviar } = busca;
  if (!preenchimento) {
    await gravar(aba, { tipo: 'escolher', faltaEnviar });
    return;
  }

  // Sem o arquivo, o resto ainda é preenchido: o campo do currículo fica amarelo com o motivo.
  const arquivo: ArquivoParaAnexar = await baixarCurriculo(preenchimento.curriculo).catch((erro: unknown) => {
    if (!(erro instanceof ErroDoRadar)) registrar(erro);
    return { erro: erro instanceof ErroDoRadar ? erro.message : 'Não consegui baixar o currículo do radar.' };
  });

  let lido: unknown;
  try {
    await chrome.scripting.executeScript({ target: { tabId: aba }, files: ['preencher.js'] });
    const [execucao] = await chrome.scripting.executeScript({
      target: { tabId: aba },
      func: (dados: Preenchimento, anexo: ArquivoParaAnexar) => globalThis.radarPreencher?.(dados, anexo) ?? null,
      args: [preenchimento, arquivo],
    });
    lido = execucao?.result;
  } catch (erro) {
    // Sem a permissão do clique, o Chrome recusa: acontece quando a aba mudou de página.
    console.warn('O Chrome não deixou preencher a aba:', erro);
    await gravar(aba, { tipo: 'aviso', mensagem: PERDEU_PERMISSAO });
    return;
  }
  const resultado = esquemaResultado.safeParse(lido);
  if (!resultado.success) {
    await gravar(aba, { tipo: 'erro', mensagem: 'Não consegui ler o formulário desta página.' });
    return;
  }
  await gravar(aba, {
    tipo: 'pronto',
    candidatura: {
      id: preenchimento.candidaturaId,
      vagaId: preenchimento.vagaId,
      cargo: preenchimento.cargo,
      empresa: preenchimento.empresa,
    },
    resultado: resultado.data,
    faltaEnviar,
    copia: (await lerFormulario(aba)) ?? [],
    erroAoEnviar: null,
  });
}

// Null quando o Chrome não deixa ler a página, como depois de ela mudar de site.
async function lerFormulario(aba: number): Promise<CampoPreenchido[] | null> {
  try {
    await chrome.scripting.executeScript({ target: { tabId: aba }, files: ['preencher.js'] });
    const [execucao] = await chrome.scripting.executeScript({
      target: { tabId: aba },
      func: () => globalThis.radarLerFormulario?.() ?? null,
    });
    return esquemaEnvioPelaExtensao.shape.campos.safeParse(execucao?.result).data ?? null;
  } catch (erro) {
    console.warn('Não deu para ler o formulário:', erro);
    return null;
  }
}

// Você clicou em Enviei no painel, depois de enviar no site: marca como enviada e guarda a cópia do formulário.
async function registrarEnvioDaAba(aba: number, candidaturaId: number): Promise<void> {
  const lido = (await chrome.storage.session.get(chaveDaAba(aba)))[chaveDaAba(aba)];
  const atual = esquemaEstado.safeParse(lido).data;
  if (atual?.tipo !== 'pronto' || atual.candidatura.id !== candidaturaId) return;
  // Depois de enviar, o site costuma trocar de página: aí vale a cópia feita logo depois de preencher.
  const daPagina = await lerFormulario(aba);
  const campos = daPagina && daPagina.length > 0 ? daPagina : atual.copia;
  try {
    await registrarEnvio(candidaturaId, campos);
  } catch (erro) {
    if (!(erro instanceof ErroDoRadar)) registrar(erro);
    const mensagem = erro instanceof ErroDoRadar ? erro.message : 'Não consegui registrar o envio. Tente de novo.';
    await gravar(aba, { ...atual, erroAoEnviar: mensagem });
    return;
  }
  await gravar(aba, {
    tipo: 'enviada',
    candidatura: atual.candidatura,
    enviadaEm: new Date().toISOString(),
    campos: campos.length,
    daPagina: campos !== atual.copia,
  });
}

// Fica na memória do navegador enquanto ele está aberto, e sai quando a aba fecha.
async function gravar(aba: number, estado: Estado): Promise<void> {
  await chrome.storage.session.set({ [chaveDaAba(aba)]: estado });
}

function registrar(erro: unknown): void {
  console.error('Preencher com o radar:', erro);
}

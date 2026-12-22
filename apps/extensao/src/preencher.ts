import type { CampoPreenchido, Preenchimento } from '@radar/contratos';
import type { ArquivoDoCurriculo } from './api';
import type { CampoDoResultado, ResultadoDoPreenchimento } from './estado';
import {
  normalizar,
  perguntaDoCampo,
  reconhecerCampo,
  respostasPorPergunta,
  valoresDoPreenchimento,
  type Descritor,
} from './reconhecer';

/*
 * Roda na página da vaga, só depois do seu clique no ícone, no "mundo isolado" da extensão: o site não vê estas
 * variáveis. Regras: só escreve em campo vazio, nunca clica, nunca envia e não toca em login, senha ou captcha.
 */

// Tipos que o radar nunca preenche. Data e número pedem formato próprio, então ficam para você.
const IGNORADOS = new Set([
  'hidden',
  'submit',
  'button',
  'reset',
  'image',
  'checkbox',
  'radio',
  'range',
  'color',
  'date',
  'datetime-local',
  'month',
  'week',
  'time',
  'number',
  'password',
]);
const VERDE = '#15803d';
const AMARELO = '#a16207';

type Campo = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

/** O currículo baixado da API, ou o motivo de não ter vindo. */
export type ArquivoParaAnexar = ArquivoDoCurriculo | { erro: string };

// O que o radar escreveu em cada campo (no de arquivo, o nome). Se você mudar, o campo passa a ser seu.
const escritosPeloRadar = new WeakMap<Campo, string>();

function preencherPagina(dados: Preenchimento, arquivo: ArquivoParaAnexar): ResultadoDoPreenchimento {
  const valores = valoresDoPreenchimento(dados);
  const salvas = respostasPorPergunta(dados.respostasSalvas);
  const resultado: ResultadoDoPreenchimento = { preenchidos: [], faltando: [], jaEscritos: 0 };

  for (const campo of document.querySelectorAll<Campo>('input, textarea, select')) {
    if (!podeMexer(campo)) continue;
    const descritor = descrever(campo);
    const chave = reconhecerCampo(descritor);
    if (chave === 'proibido') continue;
    const pergunta = perguntaDoCampo(descritor);
    const item = (motivo: string | null = null, podeSalvar = false): CampoDoResultado => ({
      rotulo: nomeVisivel(descritor),
      motivo,
      podeSalvar,
    });

    // Sites costumam esconder o campo de arquivo atrás de um botão próprio: o do currículo vale mesmo escondido.
    if (campo instanceof HTMLInputElement && campo.type === 'file') {
      if (chave === 'curriculo') anexar(campo, arquivo, item, resultado);
      else if (visivel(campo) && !campo.files?.length) {
        marcar(campo, AMARELO);
        resultado.faltando.push(item('O radar só anexa o currículo. Anexe este arquivo à mão.'));
      }
      continue;
    }
    if (!visivel(campo)) continue;
    if (campo.value.trim() !== '') {
      if (escritosPeloRadar.get(campo) === campo.value) {
        resultado.preenchidos.push(item());
      } else {
        desmarcar(campo);
        resultado.jaEscritos += 1;
      }
      continue;
    }
    // Lista de opções fica para você: escolher a opção errada é pior que deixar em branco.
    if (campo instanceof HTMLSelectElement) {
      marcar(campo, AMARELO);
      resultado.faltando.push(item('Escolha uma opção.'));
      continue;
    }
    // Primeiro o que o radar sabe; depois o que você salvou para esta pergunta.
    const valor = (chave ? valores.get(chave) : undefined) ?? (pergunta ? salvas.get(normalizar(pergunta)) : undefined);
    if (valor === undefined) {
      marcar(campo, AMARELO);
      resultado.faltando.push(item(null, pergunta !== ''));
      continue;
    }
    // Cortar a resposta mudaria o sentido dela.
    if (campo.maxLength > 0 && valor.length > campo.maxLength) {
      marcar(campo, AMARELO);
      resultado.faltando.push(item(`A resposta do radar passa do limite de ${campo.maxLength} caracteres.`));
      continue;
    }
    escrever(campo, valor);
    escritosPeloRadar.set(campo, campo.value);
    marcar(campo, VERDE);
    resultado.preenchidos.push(item());
  }
  return resultado;
}

// Lê o formulário para a cópia do Enviei. Mesmas regras: nada de senha, login, captcha ou formulário com senha.
function lerFormulario(): CampoPreenchido[] {
  const lidos: CampoPreenchido[] = [];
  for (const campo of document.querySelectorAll<Campo>('input, textarea, select')) {
    if (campo instanceof HTMLInputElement && ['hidden', 'submit', 'button', 'reset', 'image', 'password'].includes(campo.type)) continue;
    if (campo.form?.querySelector('input[type="password"]')) continue;
    const descritor = descrever(campo);
    if (reconhecerCampo(descritor) === 'proibido') continue;
    const valor = valorParaCopia(campo);
    if (valor === '') continue;
    lidos.push({ rotulo: nomeVisivel(descritor).slice(0, 300), valor: valor.slice(0, 5000) });
    if (lidos.length === 300) break;
  }
  return lidos;
}

function valorParaCopia(campo: Campo): string {
  if (campo instanceof HTMLInputElement && campo.type === 'file') return [...(campo.files ?? [])].map((f) => f.name).join(', ');
  if (!visivel(campo)) return '';
  if (campo instanceof HTMLInputElement && (campo.type === 'checkbox' || campo.type === 'radio')) return campo.checked ? 'Marcado' : '';
  if (campo instanceof HTMLSelectElement) return campo.value === '' ? '' : [...campo.selectedOptions].map((o) => o.text.trim()).join(', ');
  return campo.value.trim();
}

function podeMexer(campo: Campo): boolean {
  if (campo instanceof HTMLInputElement && IGNORADOS.has(campo.type)) return false;
  if (campo.disabled || ('readOnly' in campo && campo.readOnly)) return false;
  // Formulário com senha é de login ou cadastro: o radar não mexe em nenhum campo dele.
  return !campo.form?.querySelector('input[type="password"]');
}

function visivel(elemento: Element): boolean {
  return elemento.getClientRects().length > 0 && getComputedStyle(elemento).visibility !== 'hidden';
}

function anexar(
  campo: HTMLInputElement,
  arquivo: ArquivoParaAnexar,
  item: (motivo?: string | null) => CampoDoResultado,
  resultado: ResultadoDoPreenchimento,
): void {
  const alvo = alvoVisivel(campo);
  const atual = campo.files?.[0];
  if (atual) {
    if (escritosPeloRadar.get(campo) === atual.name) resultado.preenchidos.push(item(`Anexado: ${atual.name}`));
    else {
      desmarcar(alvo);
      resultado.jaEscritos += 1;
    }
    return;
  }
  const faltou = (motivo: string) => {
    marcar(alvo, AMARELO);
    resultado.faltando.push(item(motivo));
  };
  if ('erro' in arquivo) return faltou(arquivo.erro);
  if (!aceita(campo.accept, arquivo)) {
    return faltou(`O campo não aceita o arquivo ${arquivo.nome}. Anexe outro formato à mão.`);
  }
  try {
    const bytes = Uint8Array.from(atob(arquivo.base64), (letra) => letra.charCodeAt(0));
    const transferencia = new DataTransfer();
    transferencia.items.add(new File([bytes], arquivo.nome, { type: arquivo.tipo }));
    campo.files = transferencia.files;
  } catch (erro) {
    console.warn('Preencher com o radar: o site não deixou anexar.', erro);
    return faltou('O site não deixou anexar. Anexe o currículo à mão.');
  }
  campo.dispatchEvent(new Event('input', { bubbles: true }));
  campo.dispatchEvent(new Event('change', { bubbles: true }));
  // Alguns sites limpam o campo ao validar o arquivo.
  if (campo.files?.[0]?.name !== arquivo.nome) return faltou('O site não aceitou o arquivo. Anexe o currículo à mão.');
  escritosPeloRadar.set(campo, arquivo.nome);
  marcar(alvo, VERDE);
  resultado.preenchidos.push(item(`Anexado: ${arquivo.nome}`));
}

// O accept do campo diz os formatos: .pdf, application/pdf, application/*...
function aceita(accept: string, { nome, tipo }: ArquivoDoCurriculo): boolean {
  const formatos = accept.split(',').map((f) => f.trim().toLowerCase()).filter(Boolean);
  if (formatos.length === 0) return true;
  const extensao = nome.slice(nome.lastIndexOf('.')).toLowerCase();
  return formatos.some((f) => f === extensao || f === tipo || f === '*/*' || (f.endsWith('/*') && tipo.startsWith(f.slice(0, -1))));
}

// Campo escondido não mostra borda: a marca vai para o rótulo ou para o primeiro pai visível.
function alvoVisivel(campo: HTMLInputElement): HTMLElement {
  if (visivel(campo)) return campo;
  const rotulo = campo.labels?.[0];
  if (rotulo && visivel(rotulo)) return rotulo;
  let pai = campo.parentElement;
  while (pai && !visivel(pai)) pai = pai.parentElement;
  return pai ?? campo;
}

function descrever(campo: Campo): Descritor {
  return {
    tipo: campo instanceof HTMLTextAreaElement ? 'textarea' : campo instanceof HTMLSelectElement ? 'select' : campo.type,
    rotulo: rotuloDe(campo),
    ariaLabel: campo.getAttribute('aria-label') ?? '',
    placeholder: campo.getAttribute('placeholder') ?? '',
    name: campo.name,
    id: campo.id,
    autocomplete: campo.getAttribute('autocomplete') ?? '',
  };
}

function rotuloDe(campo: Campo): string {
  const ids = campo.getAttribute('aria-labelledby')?.split(/\s+/) ?? [];
  const porAria = ids.map((id) => textoSemCampos(document.getElementById(id))).join(' ');
  const label = campo.labels?.[0] ?? null;
  const texto = porAria.trim() || textoSemCampos(label).trim() || textoVizinho(campo);
  return texto.replace(/[*✱]/g, '').replace(/\s+/g, ' ').trim().slice(0, 200);
}

const CAMPOS = 'input, select, textarea';

// Sem label nem aria: muitos formulários, como os da Gupy, mostram a pergunta como texto logo antes do campo.
// Olha os irmãos anteriores do campo e de até dois pais, e para no primeiro texto curto.
function textoVizinho(campo: Campo): string {
  let atual: Element | null = campo;
  for (let nivel = 0; atual && nivel < 3; nivel += 1, atual = atual.parentElement) {
    for (let irmao = atual.previousElementSibling; irmao; irmao = irmao.previousElementSibling) {
      // Outro campo, ou o rótulo de outro campo, no caminho: o texto acima é dele, não deste.
      if (irmao.matches(CAMPOS) || irmao.querySelector(CAMPOS) || (irmao instanceof HTMLLabelElement && irmao.htmlFor !== '')) return '';
      const texto = textoSemCampos(irmao).replace(/\s+/g, ' ').trim();
      if (texto) return texto.length <= 200 ? texto : '';
    }
  }
  return '';
}

// Um label que envolve um select traria o texto de todas as opções junto.
function textoSemCampos(elemento: Element | null): string {
  if (!elemento) return '';
  const copia = elemento.cloneNode(true);
  if (!(copia instanceof Element)) return '';
  for (const filho of copia.querySelectorAll('input, select, textarea, option, button')) filho.remove();
  return copia.textContent;
}

function nomeVisivel(d: Descritor): string {
  return d.rotulo || d.ariaLabel || d.placeholder || d.name || 'Campo sem nome';
}

// Sites feitos em React só percebem a mudança pelo setter nativo seguido do evento "input".
function escrever(campo: HTMLInputElement | HTMLTextAreaElement, valor: string): void {
  const prototipo = campo instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(prototipo, 'value')?.set?.call(campo, valor);
  campo.dispatchEvent(new Event('input', { bubbles: true }));
  campo.dispatchEvent(new Event('change', { bubbles: true }));
}

function marcar(campo: HTMLElement, cor: string): void {
  campo.style.setProperty('outline', `3px solid ${cor}`, 'important');
  campo.style.setProperty('outline-offset', '2px', 'important');
  campo.dataset.radar = cor === VERDE ? 'preenchido' : 'falta';
}

function desmarcar(campo: HTMLElement): void {
  if (!campo.dataset.radar) return;
  campo.style.removeProperty('outline');
  campo.style.removeProperty('outline-offset');
  delete campo.dataset.radar;
}

declare global {
  var radarLerFormulario: (() => CampoPreenchido[]) | undefined;
  var radarPreencher: ((dados: Preenchimento, arquivo: ArquivoParaAnexar) => ResultadoDoPreenchimento) | undefined;
}

// O Chrome injeta o arquivo a cada clique. Fica a primeira versão, que lembra o que o radar já escreveu na página.
globalThis.radarPreencher ??= preencherPagina;
globalThis.radarLerFormulario ??= lerFormulario;

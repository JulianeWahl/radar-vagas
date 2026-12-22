import type { Preenchimento } from '@radar/contratos';
import type { CampoDoResultado, ResultadoDoPreenchimento } from './estado';
import { reconhecerCampo, valoresDoPreenchimento, type Descritor } from './reconhecer';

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

// O que o radar escreveu em cada campo. Se você mudar o texto, o campo passa a ser seu.
const escritosPeloRadar = new WeakMap<Campo, string>();

function preencherPagina(dados: Preenchimento): ResultadoDoPreenchimento {
  const valores = valoresDoPreenchimento(dados);
  const resultado: ResultadoDoPreenchimento = { preenchidos: [], faltando: [], jaEscritos: 0 };

  for (const campo of document.querySelectorAll<Campo>('input, textarea, select')) {
    if (!podeMexer(campo)) continue;
    const descritor = descrever(campo);
    const chave = reconhecerCampo(descritor);
    if (chave === 'proibido') continue;
    const item = (motivo: string | null = null): CampoDoResultado => ({ rotulo: nomeVisivel(descritor), motivo });

    if (campo instanceof HTMLInputElement && campo.type === 'file') {
      if (campo.files?.length) continue;
      marcar(campo, AMARELO);
      resultado.faltando.push(item('Anexe o currículo à mão.'));
      continue;
    }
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
    const valor = chave ? valores.get(chave) : undefined;
    if (valor === undefined) {
      marcar(campo, AMARELO);
      resultado.faltando.push(item());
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

function podeMexer(campo: Campo): boolean {
  if (campo instanceof HTMLInputElement && IGNORADOS.has(campo.type)) return false;
  if (campo.disabled || ('readOnly' in campo && campo.readOnly)) return false;
  if (campo.getClientRects().length === 0 || getComputedStyle(campo).visibility === 'hidden') return false;
  // Formulário com senha é de login ou cadastro: o radar não mexe em nenhum campo dele.
  return !campo.form?.querySelector('input[type="password"]');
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
  return (porAria.trim() || textoSemCampos(label)).replace(/[*✱]/g, '').replace(/\s+/g, ' ').trim().slice(0, 200);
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

function marcar(campo: Campo, cor: string): void {
  campo.style.setProperty('outline', `3px solid ${cor}`, 'important');
  campo.style.setProperty('outline-offset', '2px', 'important');
  campo.dataset.radar = cor === VERDE ? 'preenchido' : 'falta';
}

function desmarcar(campo: Campo): void {
  if (!campo.dataset.radar) return;
  campo.style.removeProperty('outline');
  campo.style.removeProperty('outline-offset');
  delete campo.dataset.radar;
}

declare global {
  var radarPreencher: ((dados: Preenchimento) => ResultadoDoPreenchimento) | undefined;
}

// O Chrome injeta o arquivo a cada clique. Fica a primeira versão, que lembra o que o radar já escreveu na página.
globalThis.radarPreencher ??= preencherPagina;

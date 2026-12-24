import type { Modelo, Nivel } from '@radar/contratos';
import { detectarModelo, detectarNiveis } from './classificacao';
import { acharLinkDeCandidatura, normalizarLink } from './link';
import { limparTexto } from './texto';

/** Uma vaga lida de um texto solto: mensagem do Telegram, texto colado ou lido de um print. */
export type VagaExtraida = {
  titulo: string;
  empresa: string | null;
  local: string | null;
  modelo: Modelo | null;
  niveis: Nivel[];
  /** O link para se candidatar, quando o texto traz um só. */
  link: string | null;
  descricao: string;
};

// Palavras de cargo de tecnologia. Sem uma delas, o texto não é vaga para o radar.
const CARGO =
  /\b(desenvolvedor[a]?|desenvolvedor\(a\)|dev|devs|developer|programador[a]?|engenheir[oa]|engineer|analista|analyst|estagi[aá]ri[oa]|est[aá]gio|intern|internship|trainee|designer|qa|tester|testador[a]?|devops|sre|cientista de dados|data (scientist|engineer|analyst)|arquitet[oa]|architect|tech lead|l[ií]der t[eé]cnic[oa]|suporte t[eé]cnico|support engineer|product (manager|owner|designer)|scrum master|front-?end|back-?end|full-?stack|mobile|especialista|consultor[a]?|consultor\(a\))\b/i;

// Sinais de anúncio. Uma vaga traz pelo menos dois; uma conversa sobre trabalho costuma trazer um ou nenhum.
const SINAIS = [
  /\bvagas?\b|\bjob\b|\bopening\b/i,
  /\b(contratando|contrata[cç][aã]o|hiring|oportunidade|opportunity|procuramos|buscamos|seleciona|recrutando)\b/i,
  /\b(requisitos|requirements|qualifica[cç][oõ]es|qualifications|responsabilidades|responsibilities|atividades|diferenciais|nice to have|conhecimentos? em|experi[eê]ncia (com|em))\b/i,
  /\b(sal[aá]rio|remunera[cç][aã]o|clt|pj|benef[ií]cios|benefits|bolsa(-aux[ií]lio)?|vale[ -](refei[cç][aã]o|alimenta[cç][aã]o)|salary)\b/i,
  /\b(remot[oa]|h[ií]brid[oa]|presencial|remote|hybrid|on-?site|home ?office)\b/i,
  /\b(candidat[ea]|candidatura|inscreva|inscri[cç][aã]o|inscri[cç][oõ]es|apply|envie (seu |o )?(cv|curr[ií]culo)|send (your )?(cv|resume))/i,
];

// Um link que só pode ser de vaga: o caminho fala em vaga ou candidatura, ou o site é de recrutamento.
// Com ele e um cargo, até uma mensagem curta ("Dev React Jr: link") é anúncio.
const LINK_DE_VAGA =
  /https?:\/\/[^\s<>()"]*(?:[/?&_-](?:jobs?|vagas?|careers?|positions?|apply|candidat\w*)\b|(?:gupy\.io|lever\.co|greenhouse\.io|workable\.com|inhire\.app|solides\.jobs|recrutei\.com\.br|kenoby\.com|breezy\.hr|bamboohr\.com|linkedin\.com\/jobs))/i;

// Quem procura emprego, pede indicação ou pergunta: não é anúncio de vaga.
const NAO_E_VAGA =
  /\b(procuro|estou (procurando|buscando)|busco (uma )?(vaga|oportunidade|recoloca)|open ?to ?work|#opentowork|algu[eé]m (sabe|indica|conhece|tem)|me indica|preciso de (uma )?vaga|looking for (a )?(job|role|position))\b/i;

const SEPARADOR = /^\s*([-=_*~•·—–+]\s*){3,}$/;
const ROTULO = (nomes: string) => new RegExp(`^(?:${nomes})\\s*[:：\\-–—]\\s*(.+)$`, 'i');
const ROTULO_CARGO = ROTULO('vaga|cargo|posi[cç][aã]o|position|role|t[ií]tulo|job title|fun[cç][aã]o');
const ROTULO_EMPRESA = ROTULO('empresa|company|contratante|cliente|companhia');
const ROTULO_LOCAL = ROTULO('local|localiza[cç][aã]o|cidade|location|onde|modalidade|regime de trabalho|modelo de trabalho|modelo|formato');
const ROTULO_NIVEL = ROTULO('n[ií]vel|senioridade|level|seniority');
const ROTULO_LINK = /^(?:link|candidate-se|candidatura|inscri[cç][aã]o|inscri[cç][oõ]es|apply|aplicar|para se candidatar)\b/i;
const PREFIXO_DE_ANUNCIO =
  /^(?:#?\s*vagas?\s*(?:aberta|nova)?|nova vaga|oportunidade|estamos contratando|contratamos|we'?re hiring|we are hiring|hiring|urgente)\s*(?:(?:de|para)\b|[:\-–—!|])*\s*/i;
const LIGACAO_COM_EMPRESA = /\s+(?:na|no|at|@|para a|para o|pela|pelo|in)\s+(\p{Lu}[\p{L}\p{N}&.'’\- ]{1,40})$/u;

/** Limpa uma linha para leitura: sem emoji, marcação, marcador de lista nem espaço repetido. */
export function limparLinha(linha: string): string {
  return linha
    .replace(/\p{Extended_Pictographic}|\p{Emoji_Modifier}|\u200D|\uFE0F/gu, ' ')
    .replace(/[*_~`]+/g, '')
    .replace(/^[\s>•·\-–—+●▪▫◦➡→]+/u, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function pareceVaga(texto: string): boolean {
  return motivoDeNaoParecerVaga(texto) === null;
}

/** Por que o texto não parece anúncio de vaga, ou null se parece. Também serve ao diagnóstico do Telegram. */
export function motivoDeNaoParecerVaga(texto: string): string | null {
  if (!CARGO.test(texto)) return 'sem palavra de cargo';
  if (NAO_E_VAGA.test(texto)) return 'parece pedido de vaga ou pergunta';
  if (LINK_DE_VAGA.test(texto)) return null;
  const sinais = SINAIS.filter((sinal) => sinal.test(texto)).length;
  return sinais >= 2 ? null : `só ${sinais} sinal de anúncio (precisa de 2, ou de um link de vaga)`;
}

/**
 * As vagas de um texto, na ordem em que aparecem. Um texto pode trazer várias, separadas por linhas de traços,
 * por rótulos "Vaga:" repetidos ou por parágrafos que começam com um cargo.
 * Com insistir, um texto com cargo que não passou no filtro vira uma vaga só: serve para o que você colou à mão.
 */
export function extrairVagas(texto: string, { insistir = false }: { insistir?: boolean } = {}): VagaExtraida[] {
  const limpo = limparTexto(texto);
  const vagas = separarBlocos(limpo).filter(pareceVaga).map(lerBloco);
  if (vagas.length > 0 || !insistir || !CARGO.test(limpo)) return vagas;
  return [lerBloco(limpo)];
}

function separarBlocos(texto: string): string[] {
  const porSeparador: string[][] = [[]];
  for (const linha of texto.split('\n')) {
    if (SEPARADOR.test(linha)) porSeparador.push([]);
    else porSeparador.at(-1)?.push(linha);
  }
  return porSeparador.flatMap((linhas) => separarPorCargo(linhas)).map((bloco) => bloco.trim()).filter((bloco) => bloco !== '');
}

// Dentro de um trecho, uma vaga nova começa num rótulo "Vaga:" ou num parágrafo cuja primeira linha é um cargo curto,
// mas só depois de o trecho anterior já parecer uma vaga completa.
function separarPorCargo(linhas: string[]): string[] {
  const blocos: string[][] = [[]];
  let comecoDeParagrafo = true;
  for (const linha of linhas) {
    const atual = blocos.at(-1) ?? [];
    const limpa = limparLinha(linha);
    const comecaVaga =
      ROTULO_CARGO.test(limpa) || (comecoDeParagrafo && limpa.length <= 90 && CARGO.test(limpa) && !/[:：]\s*$/.test(limpa) && !ROTULO_LINK.test(limpa));
    if (comecaVaga && atual.some((l) => l.trim() !== '') && pareceVaga(atual.join('\n')) && temCargoNoComeco(atual)) {
      blocos.push([linha]);
    } else {
      atual.push(linha);
    }
    comecoDeParagrafo = linha.trim() === '';
  }
  return blocos.map((bloco) => bloco.join('\n'));
}

// Evita cortar uma vaga cuja descrição cita outro cargo ("reporta ao Tech Lead").
function temCargoNoComeco(linhas: string[]): boolean {
  return linhas
    .map(limparLinha)
    .filter((l) => l !== '')
    .slice(0, 3)
    .some((l) => ROTULO_CARGO.test(l) || CARGO.test(l));
}

function lerBloco(bloco: string): VagaExtraida {
  const linhas = bloco.split('\n').map(limparLinha).filter((l) => l !== '');
  const rotulado = (rotulo: RegExp) => {
    for (const linha of linhas) {
      const valor = rotulo.exec(linha)?.[1]?.trim();
      if (valor) return valor;
    }
    return null;
  };

  const partes = lerTitulo(rotulado(ROTULO_CARGO) ?? linhas.slice(0, 6).find((l) => CARGO.test(l) && l.length <= 140) ?? linhas[0] ?? '');
  const empresa = curto(rotulado(ROTULO_EMPRESA)) ?? partes.empresa;
  // Sem rótulo, uma cidade com estado no texto ("em Recife/PE", "São Paulo - SP").
  const cidade = /\b(\p{Lu}[\p{L}]+(?: (?:d[aeo]s? )?\p{Lu}[\p{L}]+)*)\s?[/-]\s?([A-Z]{2})\b/u.exec(bloco);
  const local = curto(rotulado(ROTULO_LOCAL)) ?? partes.local ?? (cidade ? `${cidade[1]}/${cidade[2]}` : null);
  const modelo = detectarModelo(partes.titulo, local ?? '', bloco);
  const nivelRotulado = rotulado(ROTULO_NIVEL);
  const doTexto = detectarNiveis(bloco);
  const niveis =
    detectarNiveis(partes.titulo).length > 0
      ? detectarNiveis(partes.titulo)
      : nivelRotulado
        ? detectarNiveis(nivelRotulado)
        : doTexto.length === 1
          ? doTexto
          : [];
  return {
    titulo: partes.titulo.slice(0, 200),
    empresa,
    local: local ?? (modelo === 'remoto' ? 'Remoto' : null),
    modelo,
    niveis,
    link: lerLink(bloco),
    descricao: bloco,
  };
}

function lerTitulo(linha: string): { titulo: string; empresa: string | null; local: string | null } {
  let titulo = linha.replace(PREFIXO_DE_ANUNCIO, '').replace(/^#\S+\s*/, '').trim();
  let empresa: string | null = null;
  let local: string | null = null;

  // "Dev Backend Jr | Loja Fictícia | Remoto": o cargo, a empresa e o lugar na mesma linha.
  const partes = titulo.split(/\s+[|–—]\s+|\s+-\s+|\s*\|\s*/).map((p) => p.trim()).filter((p) => p !== '');
  if (partes.length > 1) {
    const cargo = partes.find((p) => CARGO.test(p)) ?? partes[0] ?? titulo;
    titulo = cargo;
    for (const parte of partes.filter((p) => p !== cargo)) {
      if (local === null && (detectarModelo(parte) !== null || /\b[A-Z]{2}\b$|\/[A-Z]{2}\b/.test(parte))) local = parte;
      else if (empresa === null && !CARGO.test(parte) && detectarNiveis(parte).length === 0) empresa = parte;
    }
  }
  const ligada = LIGACAO_COM_EMPRESA.exec(titulo);
  if (empresa === null && ligada?.[1] && detectarModelo(ligada[1]) === null) {
    empresa = ligada[1].trim();
    titulo = titulo.slice(0, ligada.index).trim();
  }
  return { titulo: titulo.replace(/[:!.\s]+$/, ''), empresa: curto(empresa), local: curto(local) };
}

function curto(valor: string | null): string | null {
  const limpo = valor?.replace(/[.;!]+$/, '').trim();
  return limpo && limpo.length <= 80 ? limpo : null;
}

// O link da candidatura; sem um claro, o primeiro link que não é contato nem a página inicial de um site.
function lerLink(bloco: string): string | null {
  const certo = acharLinkDeCandidatura(bloco);
  if (certo) return certo;
  for (const link of bloco.match(/https?:\/\/[^\s<>()"]+/g) ?? []) {
    const limpo = link.replace(/[.,;:!]+$/, '');
    if (!URL.canParse(limpo)) continue;
    const { hostname, pathname } = new URL(limpo);
    if (/(^|\.)(wa\.me|whatsapp\.com|t\.me)$/.test(hostname) || pathname === '/') continue;
    return normalizarLink(limpo);
  }
  return null;
}

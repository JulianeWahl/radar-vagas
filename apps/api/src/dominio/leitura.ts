import type { Modelo } from '@radar/contratos';

export type Frase = { texto: string; opcional: boolean };

const OPCIONAL = /diferencia(l|is)\b|desej[aá]ve(l|is)\b|nice to have|\bplus\b|\bbonus\b|\bpreferred\b/i;

/** Endereços citam nomes que não são requisito, como "utm_source=github". */
export function semLinks(texto: string): string {
  return texto.replace(/https?:\/\/\S+/g, ' ');
}

// Um título como "Diferenciais" vale para todas as linhas até o próximo título.
export function separarFrases(descricao: string): Frase[] {
  let secaoOpcional = false;
  return semLinks(descricao)
    .replace(/[’‘]/g, "'")
    .split('\n')
    .map((linha) => linha.trim())
    .filter(Boolean)
    .flatMap((linha) => {
      const ehTitulo = linha.length <= 60 && !/^[-*•]/.test(linha) && !/[.;,]$/.test(linha);
      if (ehTitulo) secaoOpcional = OPCIONAL.test(linha);
      return linha
        .split(/(?<=[.!?;])\s+/)
        .map((texto) => ({ texto, opcional: secaoOpcional || OPCIONAL.test(texto) }));
    });
}

const MARCAS_DA_EMPRESA = /mercado|empresa|hist[oó]ria|fundad|founded|our company|we have been/i;

/** Maior tempo mínimo de experiência exigido, em anos. "2 a 5 anos" conta como 2. */
export function anosPedidos(frases: Frase[]): number | null {
  const anos: number[] = [];
  for (const { texto, opcional } of frases) {
    if (opcional || MARCAS_DA_EMPRESA.test(texto)) continue;
    const padrao = /(\+\s?)?(?<!\d)(\d{1,2})\s?(\+)?\s?(?:(?:a|-|–|to)\s?\d{1,2}\s?)?(?:ou mais\s|or more\s)?(?:anos?|years?)\b/gi;
    for (const [, antes, numero, depois] of texto.matchAll(padrao)) {
      const exige = antes ?? depois ?? /experi[eê]n|viv[eê]ncia/i.exec(texto)?.[0];
      if (exige) anos.push(Number(numero));
    }
  }
  return anos.length > 0 ? Math.max(...anos) : null;
}

const AVANCADO = '(?:avan[cç]ad|fluen|profici|advanced|\\bC[12]\\b|flie(?:ß|ss)end|verhandlungssicher)';
const IDIOMAS = { ingles: 'ingl[eê]s|english|englisch', alemao: 'alem[aã]o|german\\b|deutsch' };

export type IdiomaExigido = 'nao' | 'opcional' | 'sim';

export function pedeAvancado(frases: Frase[], idioma: keyof typeof IDIOMAS): IdiomaExigido {
  const nome = IDIOMAS[idioma];
  // Perto e sem vírgula no meio, para não juntar "Português fluente, inglês básico".
  const padrao = new RegExp(`(?:${nome})[^,;|]{0,30}${AVANCADO}|${AVANCADO}[^,;|]{0,30}(?:${nome})`, 'i');
  const achadas = frases.filter((f) => padrao.test(f.texto));
  if (achadas.length === 0) return 'nao';
  return achadas.every((f) => f.opcional) ? 'opcional' : 'sim';
}

export type Visto = 'oferece' | 'recusa' | 'nao_informado';

// Lê a frase inteira: "Visa sponsorship is not available" é recusa.
export function lerVisto(frases: Frase[]): Visto {
  const sobreVisto = frases.filter((f) =>
    /\bvisas?\b|work permit|sponsorship|\bvisto de trabalho|\bvisto\b(?! que)/i.test(f.texto),
  );
  if (sobreVisto.length === 0) return 'nao_informado';
  const negacao = /\b(no|not|unable|cannot|can't|don't|doesn't|won't|without|unavailable|sem)\b|\bn[ãa]o(?!\p{L})/iu;
  return sobreVisto.some((f) => negacao.test(f.texto)) ? 'recusa' : 'oferece';
}

const EXTERIOR =
  /m[eé]xico|argentina|chile|col[oô]mbia|portugal|lisbo[an]|espanha|spain|madrid|barcelona|german|alemanha|deutschland|berlin|m[uü]nchen|munich|hamburg|frankfurt|k[oö]ln|austria|[aá]ustria|vienna|switzerland|su[ií][cç]a|z[uü]rich|fran[cç]a|france|paris|netherlands|holanda|amsterdam|poland|ireland|irlanda|dublin|united (states|kingdom)|estados unidos|\b(usa|eua|uk)\b|london|londres|canad[aá]|europ/i;

export function ficaNoExterior(local: string | null): boolean {
  return local !== null && EXTERIOR.test(local) && !/bra[sz]il/i.test(local);
}

export type AceitaBrasil = 'sim' | 'nao' | 'incerto';

const BRASIL = /bra[sz]il|latam|latin america|am[eé]rica latina|south america/i;
const MUNDO = /worldwide|anywhere|qualquer lugar/i;
const PAISES = '(?:the )?(?:U\\.?S\\.?A?\\b|United States|UK\\b|United Kingdom|EU\\b|European Union|Europe|Germany|Canada|Mexico)';
// Sem "i": "US" é o país, "us" é "nós".
const RESTRICOES = [
  new RegExp(`\\b${PAISES}[ -](?:only|based only|residents only)`),
  new RegExp(`(?:[Mm]ust|[Nn]eed to|[Hh]ave to) (?:be |live |reside )[^.]{0,30}\\b(?:in|within) ${PAISES}`),
  new RegExp(`(?:authorized|eligible|right) to work in ${PAISES}`),
  /(candidates|applicants) with \w+ citizenship|must be an? \w+ citizen/,
];
const RECUSA_BRASIL =
  /\b(not|cannot|can't|don't|unable|n[ãa]o)(?!\p{L})[^.]{0,40}(accept|hir|aceit|contrat|open|consider)[^.]{0,40}(bra[sz]il|latam|latin)/iu;

export function aceitaBrasil(
  vaga: { titulo: string; local: string | null; modelo: Modelo | null; descricao: string },
  frases: Frase[],
): AceitaBrasil {
  const restrita = frases.some(
    ({ texto }) => RECUSA_BRASIL.test(texto) || (!BRASIL.test(texto) && RESTRICOES.some((r) => r.test(texto))),
  );
  if (restrita || ficaNoExterior(vaga.local)) return 'nao';

  const cabecalho = `${vaga.titulo} ${vaga.local ?? ''}`;
  if (BRASIL.test(cabecalho) || MUNDO.test(cabecalho)) return 'sim';
  if (BRASIL.test(vaga.descricao) || emPortugues(vaga.descricao)) return 'sim';
  return 'incerto';
}

function emPortugues(texto: string): boolean {
  const contar = (padrao: RegExp) => texto.match(padrao)?.length ?? 0;
  return contar(/\b(de|para|com|uma|que|em|do|da)\b/gi) > contar(/\b(the|and|of|to|with|for|you|our)\b/gi);
}

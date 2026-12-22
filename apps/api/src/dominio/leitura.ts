import type { GrupoAfirmativo, IdiomaTexto, Modelo } from '@radar/contratos';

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

const PAISES_DO_LOCAL: [string, RegExp][] = [
  // Também pela sigla do estado: "Joinville/SC".
  ['Brasil', /bra[sz]il|[/,-]\s?(AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO)\b/],
  ['México', /m[eé]xico/i],
  ['Argentina', /argentina|buenos aires/i],
  ['Chile', /\bchile\b/i],
  ['Colômbia', /col[oô]mbia|bogot[aá]/i],
  ['Portugal', /portugal|lisbo[an]/i],
  ['Espanha', /espanha|spain|madrid|barcelona/i],
  ['Alemanha', /german|alemanha|deutschland|berlin|m[uü]nchen|munich|hamburg|frankfurt|k[oö]ln|cologne|stuttgart|d[uü]sseldorf|leipzig/i],
  ['Áustria', /[aá]ustria|vienna|\bwien\b/i],
  ['Suíça', /switzerland|su[ií][cç]a|z[uü]rich/i],
  ['França', /fran[cç]|\bparis\b|lyon/i],
  ['Países Baixos', /netherlands|holanda|amsterdam|den haag|eindhoven/i],
  ['Polônia', /poland|pol[oô]nia|warsaw/i],
  ['Irlanda', /\bireland|irlanda|dublin/i],
  ['Reino Unido', /united kingdom|reino unido|\buk\b|london|londres/i],
  ['Estados Unidos', /united states|estados unidos|\b(usa|eua)\b/i],
  ['Canadá', /canad[aá]|toronto|vancouver/i],
];

export function lerPais(vaga: { local: string | null; descricao: string }): string | null {
  const doLocal = PAISES_DO_LOCAL.find(([, padrao]) => padrao.test(vaga.local ?? ''))?.[0];
  return doLocal ?? (emPortugues(vaga.descricao) ? 'Brasil' : null);
}

export function ficaNoExterior(local: string | null): boolean {
  const pais = PAISES_DO_LOCAL.find(([, padrao]) => padrao.test(local ?? ''))?.[0];
  return pais !== undefined && pais !== 'Brasil';
}

const MOEDA = '(?:R\\$|BRL|US\\$|USD|EUR|€|\\$)';
const VALOR = '\\d[\\d.,]*\\d(?:\\s?(?:k|mil)\\b)?|\\d+\\s?(?:k|mil)\\b';
const FAIXA = new RegExp(
  `${MOEDA}\\s?(?:${VALOR})(?:\\s?(?:a|e|até|to|-|–)\\s?${MOEDA}?\\s?(?:${VALOR}))?(?:\\s?(?:USD|EUR|€))?(?:\\s?(?:/|por|per|ao|an?)\\s?(?:m[eê]s|month|hora|hour|ano|year))?`,
  'i',
);
const FALA_DE_SALARIO = /sal[aá]ri|remunera|bolsa|faixa|pretens|compensation|salary|\bpay\b|\bpaid\b|\b(m[eê]s|month|hora|hour|year)\b/i;
const OUTRO_DINHEIRO =
  /\b(vale|vr|va|vt|refei[cç][aã]o|alimenta[cç][aã]o|seguro|b[oô]nus|plr|equity|aux[ií]lio (?!est[aá]gio)|home office|ajuda de custo|investiment|faturament|concurso|pr[eê]mio)|milh[oõ]|bilh[oõ]|million|billion/i;

/** Copia o trecho do anúncio. Um valor sem contexto de salário é ignorado, para não adivinhar. */
export function lerSalario(descricao: string): string | null {
  let secaoDeSalario = false;
  for (const linha of semLinks(descricao).split('\n')) {
    const valor = FAIXA.exec(linha)?.[0].trim();
    const ehTitulo = linha.trim().length <= 40 && !valor;
    if (ehTitulo && linha.trim()) secaoDeSalario = /sal[aá]ri|remunera|salary|compensation/i.test(linha);
    // Verba para cursos: "Learning budget of USD 2,000 per year is a benefit, not salary".
    if (!valor || /\bbudget\b/i.test(linha)) continue;
    const ehBolsa = /bolsa|sal[aá]ri|salary/i.test(linha);
    if (OUTRO_DINHEIRO.test(linha) && !ehBolsa) continue;
    if (secaoDeSalario || FALA_DE_SALARIO.test(linha)) return valor;
  }
  return null;
}

const MATRICULA =
  /\bcursando\b|(gradua[cç][aã]o|superior|curso) em (andamento|curso)\b|matriculad|estudantes? de\b/i;
// "Degree in progress or completed" aceita formados.
const MATRICULA_EM_INGLES =
  /\benrol+ed\b|\benrol+ment in\b|\bdegree enrol+ment\b|\bdegree in progress(?! or completed)|\bcurrent [^.]{0,30}(degree|studies)\b|\bundergraduate study\b|\bgraduating in\b/i;

export function pedeMatricula(frases: Frase[]): boolean {
  return frases.some(({ texto, opcional }) => !opcional && (MATRICULA.test(texto) || MATRICULA_EM_INGLES.test(texto)));
}

// Como o anúncio nomeia cada grupo, e frases que já dizem sozinhas que a vaga é reservada.
const GRUPOS_AFIRMATIVOS: [GrupoAfirmativo, string, RegExp | null][] = [
  ['pcd', 'defici[eê]ncia|\\b(?:pcds?|pwd)\\b|disabilit', null],
  ['mulheres', 'mulher|\\bwomen\\b|\\bfemale\\b', /\bmulheres cis\b|\bfor women\b/i],
  ['pessoas_negras', 'negr[ao]s|pret[ao]s e pard', null],
  ['lgbtqia', 'lgbt|pessoas trans', null],
  ['indigenas', 'ind[ií]genas', null],
  ['mais_de_50', '\\b50\\+', null],
];

/** "Aberta também para PcD" não conta: só vaga reservada a um grupo. */
export function lerGrupoAfirmativo(titulo: string, frases: Frase[]): GrupoAfirmativo | null {
  for (const [grupo, nomes, propria] of GRUPOS_AFIRMATIVOS) {
    const reservada = new RegExp(
      `(?:somente|apenas|exclusiv\\w*|afirmativa|\\bonly\\b)[^.]{0,80}(?:${nomes})|(?:${nomes})[^.]{0,30}(?:exclusiv|\\bonly\\b)`,
      'i',
    );
    const ehReservada = (texto: string) => reservada.test(texto) || (propria?.test(texto) ?? false);
    if (new RegExp(nomes, 'i').test(titulo) || frases.some((f) => ehReservada(f.texto))) return grupo;
  }
  return null;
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

const TITULO_EM_PORTUGUES =
  /[ãõçáéíóúâêô]|\b(desenvolvedora?|programadora?|analista|engenheir[oa]|estagi[aá]ri[oa]|vaga|pessoa|de|em|para|pleno)\b/i;

/** Um resumo não diz o idioma do anúncio: o velrino resume em inglês até vagas brasileiras. */
export function lerIdioma(vaga: { titulo: string; descricao: string; resumida: boolean }): IdiomaTexto {
  const portugues = vaga.resumida ? TITULO_EM_PORTUGUES.test(vaga.titulo) : emPortugues(vaga.descricao);
  return portugues ? 'pt' : 'en';
}

// Entre português e inglês, palavras comuns como "de" e "para" decidem melhor. Só um terceiro idioma muda a conta.
function emPortugues(texto: string): boolean {
  if (!['português', 'inglês', null].includes(idiomaDoTexto(texto))) return false;
  const contar = (padrao: RegExp) => texto.match(padrao)?.length ?? 0;
  return contar(/\b(de|para|com|uma|que|em|do|da)\b/gi) > contar(/\b(the|and|of|to|with|for|you|our)\b/gi);
}

// Só palavras que não existem nos outros idiomas da lista: "de" e "que" são do português e do espanhol.
const PALAVRAS = {
  português: /(?<!\p{L})(com|uma|não|você|são|também|nós|nossa|nosso|das|dos|pelo|pela|seu|sua|ao|às|está|ou)(?!\p{L})/giu,
  inglês: /\b(the|and|of|to|with|for|you|our|we|is|are|will|your)\b/gi,
  espanhol: /(?<!\p{L})(el|los|las|y|del|con|es|nuestro|nuestra|usted|también|años|está|puesto)(?!\p{L})/giu,
  alemão: /(?<!\p{L})(und|der|die|das|mit|für|wir|ist|nicht|sie|ein|eine|auf|bei|von|zu|deine|du)(?!\p{L})/giu,
  francês: /(?<!\p{L})(le|les|et|des|nous|vous|est|avec|une|dans|du|au|sur|votre)(?!\p{L})/giu,
  italiano: /(?<!\p{L})(il|gli|della|delle|sono|nostro|nostra|lavoro|anni|che|per|con|una|nel)(?!\p{L})/giu,
  holandês: /(?<!\p{L})(het|een|en|van|voor|wij|je|jij|met|zijn|naar|ons|onze)(?!\p{L})/giu,
};
export type IdiomaDoAnuncio = keyof typeof PALAVRAS;

/** O idioma com mais palavras típicas. Abaixo de 5, o texto é curto demais para dizer. */
export function idiomaDoTexto(texto: string): IdiomaDoAnuncio | null {
  const limpo = semLinks(texto);
  let melhor: IdiomaDoAnuncio | null = null;
  let maximo = 4;
  for (const [idioma, padrao] of Object.entries(PALAVRAS) as [IdiomaDoAnuncio, RegExp][]) {
    const total = limpo.match(padrao)?.length ?? 0;
    if (total > maximo) [melhor, maximo] = [idioma, total];
  }
  return melhor;
}

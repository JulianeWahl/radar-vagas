import type { Frase } from './leitura';

/** A partir de quantos anos pedidos a vaga de pleno deixa de ser "possível". */
export const ANOS_QUE_BARRAM = 3;

// Liderança e arquitetura barram mesmo como requisito comum: são o que separa o pleno de verdade do júnior.
// Fica de fora o que aparece como diferencial (frase opcional).
const LIDERANCA = /\b(lideran[çc]a|liderar|l[ií]der(?:es)?|tech lead|team lead|lead(?:ing)? (?:a |the )?team|leadership|gest[aã]o de (?:equipe|time|pessoas))\b/i;
const ARQUITETURA = /\b(arquitet\p{L}*|architect\p{L}*)/iu;

// "Pleno júnior", "júnior/pleno", "aceitamos júnior com experiência": a empresa já diz que aceita quem está subindo.
const FRASE_DE_ENTRADA =
  /\b(pleno[\s/-]*j[uú]nior|j[uú]nior[\s/-]*(?:ou\s+)?pleno|j[uú]nior (?:com|com boa|com alguma) experi[eê]ncia|j[uú]nior avan[çc]ad[oa]|aceita(?:mos)? (?:\p{L}+ )?j[uú]nior(?: com (?:boa |alguma )?experi[eê]ncia)?)/iu;

export type DadosDoPleno = {
  titulo: string;
  frases: Frase[];
  /** De anosPedidos: o menor número de uma faixa ("1 a 2 anos" vale 1). */
  anos: number | null;
  /** Inglês avançado ou fluente como requisito, não como diferencial. */
  inglesObrigatorio: boolean;
  /** As tecnologias centrais da vaga que são foco no perfil. */
  focoNoCentro: string[];
};

/**
 * A vaga de pleno em que dá para passar: até 2 anos (ou não diz), sem liderança, arquitetura nem inglês avançado
 * obrigatório, e com a stack central no seu foco ou uma frase de quem aceita júnior. Devolve o motivo, ou null.
 */
export function lerPlenoPossivel({ titulo, frases, anos, inglesObrigatorio, focoNoCentro }: DadosDoPleno): string | null {
  if (anos !== null && anos >= ANOS_QUE_BARRAM) return null;
  if (inglesObrigatorio) return null;
  const exigidas = [titulo, ...frases.filter((f) => !f.opcional).map((f) => f.texto)];
  if (exigidas.some((texto) => LIDERANCA.test(texto) || ARQUITETURA.test(texto))) return null;

  const frase = [titulo, ...frases.map((f) => f.texto)].map((texto) => FRASE_DE_ENTRADA.exec(texto)?.[0]).find(Boolean);
  if (focoNoCentro.length === 0 && !frase) return null;

  const partes = [
    anos === null ? 'não diz quantos anos pede' : `pede ${faixaDeAnos(frases, anos)}`,
    ...(focoNoCentro.length > 0 ? [`a stack bate (${new Intl.ListFormat('pt-BR').format(focoNoCentro)})`] : []),
    ...(frase ? [`diz "${frase.toLowerCase()}"`] : []),
  ];
  return `Pleno possível: ${new Intl.ListFormat('pt-BR').format(partes)}`;
}

/** "1 a 2 anos" quando o anúncio dá a faixa; senão "1 ano". */
function faixaDeAnos(frases: Frase[], anos: number): string {
  for (const { texto } of frases) {
    const faixa = /(?<!\d)(\d{1,2})\s?(?:a|-|–|to|até)\s?(\d{1,2})\s?(?:anos?|years?)\b/i.exec(texto);
    if (faixa && Number(faixa[1]) === anos) return `${faixa[1]} a ${faixa[2]} anos`;
  }
  return `${anos} ${anos === 1 ? 'ano' : 'anos'}`;
}

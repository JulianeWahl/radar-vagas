import { normalizarLink } from './link';

export type VagaParaComparar = {
  id: number;
  titulo: string;
  empresa: string | null;
  url: string | null;
  urlCandidatura: string | null;
};

export type Relacao = {
  /** A vaga que entrou antes no radar e parece ser a mesma. */
  repetidaDeId: number | null;
  /** Igual para vagas da mesma empresa. */
  grupo: string;
};

/** Duas vagas parecem a mesma se têm o mesmo link, ou a mesma empresa e o mesmo título. */
export function relacionarVagas(vagas: VagaParaComparar[]): Map<number, Relacao> {
  const primeiraCom = new Map<string, number>();
  const empresaDa = new Map<number, string>();
  const originalDe = new Map<number, number>();

  for (const vaga of [...vagas].sort((a, b) => a.id - b.id)) {
    const empresa = normalizarEmpresa(vaga.empresa);
    const chaves = [vaga.url, vaga.urlCandidatura].flatMap((link) => (link ? [`link:${normalizarLink(link)}`] : []));
    const cargo = chaveDoCargo(vaga.empresa, vaga.titulo);
    if (cargo) chaves.push(`cargo:${cargo}`);

    const original = chaves.map((chave) => primeiraCom.get(chave)).find((id) => id !== undefined) ?? vaga.id;
    originalDe.set(vaga.id, original);
    for (const chave of chaves) if (!primeiraCom.has(chave)) primeiraCom.set(chave, original);
    if (empresa && !empresaDa.has(original)) empresaDa.set(original, empresa);
  }

  return new Map(
    vagas.map((vaga) => {
      const original = originalDe.get(vaga.id) ?? vaga.id;
      // Um anúncio sem empresa usa a que a cópia dele informa.
      const empresa = normalizarEmpresa(vaga.empresa) || empresaDa.get(original);
      return [vaga.id, { repetidaDeId: original === vaga.id ? null : original, grupo: empresa || `vaga ${original}` }];
    }),
  );
}

/** Mesma empresa e mesmo título dão a mesma chave. Sem empresa, não há chave: o título sozinho é comum demais. */
export function chaveDoCargo(empresa: string | null, titulo: string): string | null {
  const nome = normalizarEmpresa(empresa);
  return nome ? `${nome}|${normalizar(titulo)}` : null;
}

function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/\([ao]s?\)/g, '')
    .replace(/[^\p{L}\p{N}+#]+/gu, ' ')
    .trim();
}

function normalizarEmpresa(empresa: string | null): string {
  return normalizar(empresa ?? '').replace(/(?: (?:ltda|s a|sa|eireli|me|inc|llc))+$/, '');
}

/** O título sem acento, caixa, "(a)" e pontuação: "Desenvolvedor(a) Front-end Jr." e "desenvolvedor front end jr" ficam iguais. */
export function normalizarTitulo(titulo: string): string {
  return normalizar(titulo);
}

/** Acima disso, dois anúncios sem empresa, com o mesmo título e postados perto, são a mesma vaga. */
export const SIMILARIDADE_MINIMA = 0.9;
/** Distância máxima entre as duas postagens para comparar o texto. */
export const DIAS_PARA_COMPARAR_TEXTO = 7;

/**
 * Quanto dois textos se parecem, de 0 a 1: o coeficiente de Dice sobre os pares de palavras seguidas.
 * Links ficam de fora, porque o mesmo anúncio chega com parâmetros de rastreio diferentes em cada grupo.
 */
export function similaridade(a: string, b: string): number {
  const pa = paresDePalavras(a);
  const pb = paresDePalavras(b);
  const total = somar(pa) + somar(pb);
  if (total === 0) return 0;
  let comuns = 0;
  for (const [par, n] of pa) comuns += Math.min(n, pb.get(par) ?? 0);
  return (2 * comuns) / total;
}

function paresDePalavras(texto: string): Map<string, number> {
  const palavras = normalizar(texto.replace(/https?:\/\/\S+/gi, ' ')).split(' ').filter(Boolean);
  const pares = new Map<string, number>();
  // Texto de uma palavra só ainda conta, como um "par" consigo mesma.
  const lista = palavras.length === 1 ? [`${palavras[0]}`] : palavras.slice(1).map((p, i) => `${palavras[i]} ${p}`);
  for (const par of lista) pares.set(par, (pares.get(par) ?? 0) + 1);
  return pares;
}

const somar = (mapa: Map<string, number>) => [...mapa.values()].reduce((a, b) => a + b, 0);

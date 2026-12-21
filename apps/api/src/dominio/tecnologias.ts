import type { Perfil } from '@radar/contratos';
import { semLinks } from './leitura';

// Linguagens e frameworks que podem ser o centro de uma vaga. Ferramentas como Docker ficam fora.
// Sem "i" nos nomes que também são palavras comuns: Go, Rust, Swift, Scala, Spring.
const CATALOGO: [string, RegExp][] = [
  ['React Native', termo('react[ -]?native')],
  // "ReAct" é uma técnica de IA.
  ['React', termo('(?:[Rr]eact|REACT)(?:\\.?[Jj][Ss])?(?![ -]?[Nn]ative)', 'u')],
  ['Next.js', termo('next\\.?js')],
  ['Angular', termo('angular(?:\\.?js)?')],
  ['Vue', termo('vue(?:\\.?js)?')],
  ['Svelte', termo('svelte')],
  ['TypeScript', termo('typescript')],
  ['JavaScript', termo('javascript')],
  ['Node.js', termo('node(?:\\.?js)?')],
  ['NestJS', termo('nest\\.?js')],
  ['Java', termo('java')],
  ['Spring', termo('Spring(?! 20\\d\\d)', 'u')],
  ['Kotlin', termo('kotlin')],
  ['Python', termo('python')],
  ['Django', termo('django')],
  ['Flask', termo('flask')],
  ['FastAPI', termo('fastapi')],
  ['.NET', termo('(?:\\.net|dotnet|asp\\.net|net core|net(?=\\s*[-+(]))')],
  ['C#', termo('c#')],
  ['C++', termo('c\\+\\+')],
  ['PHP', termo('php')],
  ['Laravel', termo('laravel')],
  ['Ruby', termo('ruby|rails')],
  ['Go', termo('Golang|Go(?=\\s*(?:[,/|)]|$))', 'um')],
  ['Rust', termo('Rust', 'u')],
  ['Swift', termo('Swift', 'u')],
  ['Flutter', termo('flutter')],
  ['Scala', termo('Scala', 'u')],
  ['Elixir', termo('elixir')],
  ['WordPress', termo('wordpress')],
  ['Salesforce', termo('salesforce')],
];

// \b não serve: não entende acentos nem nomes como "C#" e ".NET".
function termo(padrao: string, opcoes = 'iu'): RegExp {
  return new RegExp(`(?<![\\p{L}\\p{N}])(?:${padrao})(?![\\p{L}\\p{N}#]|\\+\\+)`, opcoes);
}

const LINGUAGENS = new Set([
  'TypeScript', 'JavaScript', 'Java', 'Kotlin', 'Python', 'C#', 'C++', 'PHP', 'Ruby', 'Go', 'Rust', 'Swift', 'Scala', 'Elixir',
]);

export const citaLinguagem = (texto: string): boolean => detectarTecnologias(texto).some((t) => LINGUAGENS.has(t));

export function detectarTecnologias(texto: string): string[] {
  return CATALOGO.filter(([, padrao]) => padrao.test(texto)).map(([nome]) => nome);
}

/** As tecnologias mais citadas em um texto. Empate devolve todas. */
export function maisCitadas(texto: string): string[] {
  const contagem = CATALOGO.map(([nome, padrao]) => {
    const todas = new RegExp(padrao.source, `${padrao.flags}g`);
    return { nome, vezes: texto.match(todas)?.length ?? 0 };
  });
  const maximo = Math.max(...contagem.map((c) => c.vezes));
  return maximo === 0 ? [] : contagem.filter((c) => c.vezes === maximo).map((c) => c.nome);
}

export function citaTermo(texto: string, nome: string): boolean {
  return termo(nome.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(texto);
}

type Habilidade = Perfil['habilidades'][number];

export function textoDaVaga(vaga: { titulo: string; tags: string[]; descricao: string }): string {
  return `${vaga.titulo}\n${vaga.tags.join(', ')}\n${semLinks(vaga.descricao)}`;
}

/** Separa o que a vaga cita entre o que está e o que não está no perfil. */
export function cruzarComPerfil(texto: string, habilidades: Habilidade[]) {
  const citadas = detectarTecnologias(texto);
  const doCatalogo = new Map<string, Habilidade>();
  const pedidas = habilidades.filter((habilidade) => {
    const nomes = [habilidade.nome, ...habilidade.sinonimos];
    const tecnologias = nomes.flatMap(detectarTecnologias);
    tecnologias.forEach((t) => doCatalogo.set(t, habilidade));
    return tecnologias.length > 0 ? tecnologias.some((t) => citadas.includes(t)) : nomes.some((n) => citaTermo(texto, n));
  });
  return { pedidas, doCatalogo, desconhecidas: citadas.filter((t) => !doCatalogo.has(t)) };
}

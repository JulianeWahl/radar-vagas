// Linguagens e frameworks que podem ser o centro de uma vaga. Ferramentas como Docker ficam fora.
// Sem "i" nos nomes que também são palavras comuns: Go, Rust, Swift, Scala, Spring.
const CATALOGO: [string, RegExp][] = [
  ['React Native', termo('react[ -]?native')],
  ['React', termo('react(?:\\.?js)?(?![ -]?native)')],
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

export function detectarTecnologias(texto: string): string[] {
  return CATALOGO.filter(([, padrao]) => padrao.test(texto)).map(([nome]) => nome);
}

export function citaTermo(texto: string, nome: string): boolean {
  return termo(nome.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(texto);
}

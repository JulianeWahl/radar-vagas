// Confere o build da demonstração pública (apps/web/dist-demo) procurando os seus dados reais:
// nome, e-mails, telefone e links do perfil, lidos do banco local, do .env, de dados/perfil.json e do git.
// Só roda no seu computador. Nunca mostra os dados: diz só quantas vezes cada tipo apareceu.
// Uso: npm run demo:conferir
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const RAIZ = resolve(import.meta.dirname, "..");
const BUILD = join(RAIZ, "apps/web/dist-demo");
// O único lugar em que o seu usuário do GitHub pode aparecer: o link do código, pedido na faixa.
const PERMITIDO = "https://github.com/JulianeWahl/radar-vagas";

if (!existsSync(BUILD)) {
  console.error(
    "Não achei apps/web/dist-demo. Rode antes: npm run build:demo -w @radar/web",
  );
  process.exit(1);
}

const termos = {
  nome: new Set(),
  email: new Set(),
  telefone: new Set(),
  link: new Set(),
};
const juntar = (tipo, valor) => {
  const limpo = typeof valor === "string" ? valor.trim() : "";
  if (limpo.length >= 4) termos[tipo].add(limpo);
};

// 1. O perfil real, no banco local.
const env = existsSync(join(RAIZ, ".env"))
  ? readFileSync(join(RAIZ, ".env"), "utf8")
  : "";
const doEnv = (chave) =>
  env.match(new RegExp(`^${chave}=(.*)$`, "m"))?.[1]?.trim() ?? "";
const consulta = `SELECT json_build_object('nome', nome, 'email', email, 'telefone', telefone, 'linkedin', linkedin, 'github', github, 'portfolio', portfolio) FROM "Perfil";`;
const banco = spawnSync(
  "docker",
  [
    "compose",
    "exec",
    "-T",
    "banco",
    "sh",
    "-c",
    'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tA',
  ],
  {
    cwd: RAIZ,
    input: consulta,
    encoding: "utf8",
  },
);
let perfisNoBanco = 0;
if (banco.status === 0) {
  for (const linha of banco.stdout
    .split("\n")
    .filter((l) => l.trim().startsWith("{"))) {
    const perfil = JSON.parse(linha);
    perfisNoBanco++;
    juntar("nome", perfil.nome);
    juntar("email", perfil.email);
    juntar("telefone", perfil.telefone);
    for (const link of [perfil.linkedin, perfil.github, perfil.portfolio])
      juntar("link", link);
  }
} else {
  console.warn(
    "Aviso: não consegui ler o perfil do banco (o Docker está aberto?). Sigo com as outras fontes.",
  );
}

// 2. O .env, dados/perfil.json e o git.
juntar("email", doEnv("GMAIL_CONTA"));
const perfilArquivo = join(RAIZ, "dados/perfil.json");
if (existsSync(perfilArquivo))
  juntar("nome", JSON.parse(readFileSync(perfilArquivo, "utf8")).nome);
const git = (chave) =>
  spawnSync("git", ["config", chave], {
    cwd: RAIZ,
    encoding: "utf8",
  }).stdout.trim();
juntar("nome", git("user.name"));
juntar("email", git("user.email"));

// O sobrenome sozinho também conta. "Juliane" fica de fora: é o nome da Juliane Demo.
const ehJuliane = (texto) =>
  texto
    .normalize("NFKD")
    .replace(/[^a-z]/gi, "")
    .toLowerCase() === "juliane";
for (const nome of [...termos.nome]) {
  if (ehJuliane(nome)) termos.nome.delete(nome);
  for (const parte of nome.split(/\s+/))
    if (parte.length >= 4 && !ehJuliane(parte)) termos.nome.add(parte);
}

const total = Object.values(termos).reduce(
  (soma, conjunto) => soma + conjunto.size,
  0,
);
if (total === 0) {
  console.error(
    "Não achei nenhum dado seu para procurar. A conferência não vale: abra o Docker e rode de novo.",
  );
  process.exit(1);
}

// 3. Todos os arquivos do build, como texto.
const arquivos = [];
const andar = (pasta) => {
  for (const nome of readdirSync(pasta)) {
    const caminho = join(pasta, nome);
    if (statSync(caminho).isDirectory()) andar(caminho);
    else arquivos.push(caminho);
  }
};
andar(BUILD);
const texto = arquivos
  .map((a) => readFileSync(a, "latin1") + "\n" + readFileSync(a, "utf8"))
  .join("\n")
  .split(PERMITIDO)
  .join("")
  .toLowerCase();
const digitos = (valor) => valor.replace(/\D/g, "");

const contar = {
  nome: [...termos.nome].filter((t) => texto.includes(t.toLowerCase())).length,
  email: [...termos.email].filter((t) => texto.includes(t.toLowerCase()))
    .length,
  link: [...termos.link].filter((t) =>
    texto.includes(
      t
        .toLowerCase()
        .replace(/^https?:\/\//, "")
        .replace(/\/$/, ""),
    ),
  ).length,
  // Os últimos 8 dígitos, com ou sem espaço, traço, ponto ou parênteses entre eles.
  telefone: [...termos.telefone].filter((t) => {
    const fim = digitos(t).slice(-8);
    return (
      fim.length === 8 &&
      new RegExp(fim.split("").join("[\\s().-]{0,3}")).test(texto)
    );
  }).length,
};

console.log(
  `Arquivos conferidos: ${arquivos.length}. Perfis lidos do banco: ${perfisNoBanco}.`,
);
for (const tipo of Object.keys(contar)) {
  console.log(
    `  ${tipo}: ${termos[tipo].size} procurado(s), ${contar[tipo]} encontrado(s)`,
  );
}
const achados = Object.values(contar).reduce((soma, n) => soma + n, 0);
if (achados > 0) {
  console.error("ATENÇÃO: o build tem dado seu. Não publique.");
  process.exit(1);
}
console.log(
  `Nenhum dado seu no build. O único link com o seu usuário é o do código: ${PERMITIDO}`,
);

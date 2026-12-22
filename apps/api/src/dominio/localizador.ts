import { normalizarLink } from './link';

export type CandidaturaParaLocalizar = {
  id: number;
  empresa: string | null;
  cargo: string;
  autorizadaEm: Date;
  enviadaEm: Date | null;
  /** O anúncio e o site da candidatura, da cópia guardada ao autorizar. */
  links: string[];
};

export type Candidata = { id: number; pontos: number; motivos: string[] };
export type Certeza = 'clara' | 'duvida' | 'nenhuma';
export type ResultadoLocalizador = { candidatas: Candidata[]; certeza: Certeza; alertas: string[] };

// Todos os números do localizador ficam aqui.
export const PONTOS = { link: 60, empresa: 50, parteDaEmpresa: 30, dominio: 50, cargo: 25, parteDoCargo: 10, data: 15 };
/** "Clara" pede pelo menos a empresa ou o domínio, e uma distância boa da segunda colocada. */
const CLARA = { minimo: 50, distancia: 30 };
const MAXIMO_DE_CANDIDATAS = 3;

export function localizar(texto: string, candidaturas: CandidaturaParaLocalizar[]): ResultadoLocalizador {
  const leitura = lerTexto(texto);
  const candidatas = candidaturas
    .map((c) => pontuar(c, leitura))
    .filter((c) => c.pontos > 0)
    .sort((a, b) => b.pontos - a.pontos || b.id - a.id)
    .slice(0, MAXIMO_DE_CANDIDATAS);
  return { candidatas, certeza: certeza(candidatas), alertas: alertasDeGolpe(texto) };
}

function certeza([primeira, segunda]: Candidata[]): Certeza {
  if (!primeira) return 'nenhuma';
  const longe = !segunda || primeira.pontos - segunda.pontos >= CLARA.distancia;
  return primeira.pontos >= CLARA.minimo && longe ? 'clara' : 'duvida';
}

// ---------- Leitura do texto colado ----------

type Leitura = {
  palavras: Set<string>;
  /** O texto normalizado, com espaços nas pontas, para achar uma expressão inteira. */
  frase: string;
  /** O texto todo sem espaços: "Conta Azul" também casa com "contaazul". */
  junto: string;
  /** Só o nome da empresa, e não uma mensagem. */
  curto: boolean;
  /** Quando é só o nome: sem espaços nem "Ltda.". */
  nomeDigitado: string;
  dominios: string[];
  links: string[];
  datas: { dia: number; mes: number; ano: number | null }[];
};

export function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/(\p{L})-(\p{L})/gu, '$1$2')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function lerTexto(texto: string): Leitura {
  const normal = normalizar(texto);
  const links = (texto.match(/https?:\/\/[^\s<>"')]+/g) ?? []).flatMap((l) => {
    try {
      // A pontuação que fecha a frase não faz parte do link.
      return [normalizarLink(l.replace(/[.,;:!?]+$/, ''))];
    } catch {
      return []; // Link quebrado na mensagem não impede o resto da leitura.
    }
  });
  return {
    palavras: new Set(normal.split(' ')),
    frase: ` ${normal} `,
    junto: normal.replaceAll(' ', ''),
    curto: texto.trim().length <= 60 && !texto.includes('\n'),
    nomeDigitado: nomeDaEmpresa(texto).join(''),
    dominios: [...new Set([...texto.matchAll(/[\w.+-]+@([\w-]+(?:\.[\w-]+)+)/g)].map((m) => (m[1] ?? '').toLowerCase()))],
    links,
    datas: lerDatas(texto),
  };
}

const MESES = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

function lerDatas(texto: string): Leitura['datas'] {
  const datas: Leitura['datas'] = [];
  for (const [, dia, mes, ano] of texto.matchAll(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/g)) {
    datas.push({ dia: Number(dia), mes: Number(mes), ano: ano ? Number(ano.length === 2 ? `20${ano}` : ano) : null });
  }
  for (const [, dia, nome] of normalizar(texto).matchAll(/\b(\d{1,2}) de (\p{L}+)/gu)) {
    const mes = MESES.indexOf(nome ?? '') + 1;
    if (mes > 0) datas.push({ dia: Number(dia), mes, ano: null });
  }
  return datas.filter((d) => d.dia >= 1 && d.dia <= 31 && d.mes >= 1 && d.mes <= 12);
}

// ---------- Comparação ----------

// Não identificam a empresa: "Acme Tecnologia Ltda." vira "acme".
const SOBRENOMES = new Set(['ltda', 'sa', 's', 'a', 'inc', 'llc', 'ltd', 'gmbh', 'me', 'eireli', 'co', 'corp', 'group', 'grupo', 'tecnologia', 'technologies', 'technology', 'tech', 'brasil', 'brazil', 'do', 'da', 'de', 'the']);
const PALAVRAS_DO_CARGO_SEM_PESO = new Set(['de', 'da', 'do', 'e', 'em', 'para', 'a', 'o', 'pessoa', 'vaga', 'junior', 'jr', 'pleno', 'senior', 'remoto', 'remota', 'hibrido', 'presencial', 'i', 'ii', 'iii']);
// Provedores de e-mail e sistemas de recrutamento: o domínio não diz qual é a empresa.
const PROVEDORES = /^(gmail|googlemail|outlook|hotmail|live|yahoo|icloud|me|uol|bol|terra|proton|protonmail)\./;
const SISTEMAS = /(^|\.)(gupy\.io|greenhouse\.io|lever\.co|ashbyhq\.com|inhire\.app|inhire\.com\.br|linkedin\.com|indeed\.com|myworkdayjobs\.com|smartrecruiters\.com|recrutei\.com\.br|solides\.com\.br|teamtailor\.com|workable\.com|breezy\.hr|vagas\.com\.br|catho\.com\.br)$/;
const SUFIXOS = /\.(com|net|org|io|app|dev|co|tech)(\.br)?$|\.br$/;

/** Nome que identifica o dono do domínio: "jobs.acme.com.br" vira "acme", "acme.gupy.io" também. */
export function nomeDoDominio(dominio: string): string | null {
  const host = dominio.toLowerCase().replace(/^www\./, '');
  if (PROVEDORES.test(host)) return null;
  const sistema = SISTEMAS.exec(host);
  if (sistema) {
    const antes = host.slice(0, sistema.index).split('.').at(-1);
    return antes ? antes.replace(/-/g, '') : null;
  }
  return host.replace(SUFIXOS, '').split('.').at(-1)?.replace(/-/g, '') ?? null;
}

function nomeDaEmpresa(empresa: string): string[] {
  return normalizar(empresa)
    .split(' ')
    .filter((p) => p && !SOBRENOMES.has(p));
}

function pontuar(c: CandidaturaParaLocalizar, leitura: Leitura): Candidata {
  const motivos: [number, string][] = [];
  const linksDaVaga = c.links.flatMap((l) => {
    try {
      return [normalizarLink(l)];
    } catch {
      return []; // Cópia antiga com link inválido só deixa de contar.
    }
  });
  if (leitura.links.some((l) => linksDaVaga.includes(l))) motivos.push([PONTOS.link, 'Cita o link da vaga']);

  const nome = c.empresa ? nomeDaEmpresa(c.empresa) : [];
  const nomeJunto = nome.join('');
  if (nome.length > 0 && c.empresa) {
    const inteiro = !leitura.curto && (leitura.frase.includes(` ${nome.join(' ')} `) || (nomeJunto.length >= 5 && leitura.junto.includes(nomeJunto)));
    // Digitado só o nome: igual vale a empresa; só o começo, como "Stone" para "Stone Pagamentos", vale parte dela.
    const digitado = leitura.curto && leitura.nomeDigitado.length >= 3 ? leitura.nomeDigitado : null;
    const [primeira = ''] = nome;
    if (inteiro || digitado === nomeJunto) motivos.push([PONTOS.empresa, `Cita a empresa ${c.empresa}`]);
    else if (digitado && nomeJunto.startsWith(digitado)) motivos.push([PONTOS.parteDaEmpresa, `O nome começa como ${c.empresa}`]);
    else if (nome.length > 1 && primeira.length >= 4 && leitura.palavras.has(primeira)) {
      motivos.push([PONTOS.parteDaEmpresa, `Cita parte do nome da empresa: ${primeira}`]);
    }
  }

  const nomesDaVaga = [nomeJunto, ...linksDaVaga.map((l) => nomeDoDominio(new URL(l).hostname))].filter(
    (n): n is string => !!n && n.length >= 3,
  );
  const dominio = leitura.dominios.find((d) => {
    const dono = nomeDoDominio(d);
    return dono !== null && dono.length >= 3 && nomesDaVaga.some((n) => n === dono || (dono.length >= 4 && n.startsWith(dono)));
  });
  if (dominio) motivos.push([PONTOS.dominio, `E-mail de @${dominio}, que combina com a empresa ou o site da vaga`]);

  const cargo = normalizar(c.cargo)
    .split(' ')
    .filter((p) => p.length > 1 && !PALAVRAS_DO_CARGO_SEM_PESO.has(p));
  // "desenvolvedor" casa com "desenvolvedora" e vice-versa.
  const parecidas = (a: string, b: string) => a === b || (Math.min(a.length, b.length) >= 5 && (a.startsWith(b) || b.startsWith(a)));
  const achadas = cargo.filter((p) => [...leitura.palavras].some((t) => parecidas(t, p)));
  if (cargo.length > 0 && achadas.length === cargo.length && !leitura.curto) motivos.push([PONTOS.cargo, `Cita o cargo ${c.cargo}`]);
  else if (achadas.length > 0 && achadas.length * 2 >= cargo.length && !leitura.curto) {
    motivos.push([PONTOS.parteDoCargo, `Cita parte do cargo: ${achadas.join(', ')}`]);
  }

  const marcos: [Date, string][] = [[c.autorizadaEm, 'autorizou'], ...(c.enviadaEm ? [[c.enviadaEm, 'enviou'] as [Date, string]] : [])];
  const data = leitura.datas
    .flatMap((d) => marcos.map(([marco, acao]) => ({ d, marco, acao })))
    .find(({ d, marco }) => Math.abs(diferencaEmDias(d, marco)) <= 3);
  if (data) motivos.push([PONTOS.data, `Cita ${String(data.d.dia).padStart(2, '0')}/${String(data.d.mes).padStart(2, '0')}, perto do dia em que você ${data.acao}`]);

  return { id: c.id, pontos: motivos.reduce((s, [p]) => s + p, 0), motivos: motivos.map(([, m]) => m) };
}

function diferencaEmDias({ dia, mes, ano }: Leitura['datas'][number], marco: Date): number {
  const data = Date.UTC(ano ?? marco.getFullYear(), mes - 1, dia);
  return Math.round((data - Date.UTC(marco.getFullYear(), marco.getMonth(), marco.getDate())) / 86_400_000);
}

// ---------- Golpe ----------

const GOLPES: { padroes: RegExp[]; aviso: string }[] = [
  {
    padroes: [
      /\b(pague|pagar|paga|deposite|depositar|deposito|transfira|transferir|transferencia)\b[^.]{0,50}\b(taxa|valor|r\$|reais|pix|boleto|inscricao|curso|material|kit|uniforme|exame)/,
      /\btaxa (de )?(inscricao|cadastro|treinamento|matricula|processamento|adesao)\b/,
      // Só o Pix como pagamento: "experiência com Pix" aparece em vaga séria de banco.
      /\b(chave pix|via pix|pelo pix|por pix|no pix|um pix|o pix de|pix de r\$)/,
      /\b(pay|send|wire|transfer)\b[^.]{0,50}\b(fee|deposit|payment|money|usd|gift ?cards?|bitcoin|crypto)/,
      /\b(application|training|processing|registration|equipment) fee\b/,
    ],
    aviso: 'Pede dinheiro. Empresa séria não cobra para contratar: não pague nada.',
  },
  {
    padroes: [
      /dados bancarios|agencia e (a )?conta|numero do cartao|senha do (banco|cartao|app)|\bcvv\b/,
      /bank (account|details|login)|routing number|card number|online banking/,
    ],
    aviso: 'Pede dados bancários. Eles só entram depois da contratação, no setor de pessoal, nunca numa primeira conversa.',
  },
  {
    padroes: [
      /\b(foto|imagem|copia|scan|selfie)\b[^.]{0,30}\b(rg|cpf|cnh|documento|identidade|passaporte)\b/,
      /\b(photo|picture|scan|copy|selfie)\b[^.]{0,30}\b(id|passport|driver'?s? licen[cs]e|identity card|document)\b/,
    ],
    aviso: 'Pede foto de documento. Confirme a empresa por outro canal antes de mandar, e nunca mande selfie com documento.',
  },
  {
    padroes: [
      /\b(envie|mande|manda|mandar|enviar|send)\b[^.]{0,30}\b(fotos? (sua|suas|de corpo|de rosto|pessoais?)|suas fotos|your (photos?|pictures?))\b/,
    ],
    aviso: 'Pede fotos suas. Vaga de tecnologia não precisa de foto para começar o processo.',
  },
  {
    padroes: [
      /\b(envie|enviem|enviar|mande|mandem|manda|mandar|informe|informem|informar|passe|passem|passar|preencha|preencham|send)\b(?:(?!foto|copia|scan|imagem|photo)[^.]){0,40}\b(cpf|rg|data de nascimento|nome da mae|endereco completo|titulo de eleitor|ssn|social security|date of birth)\b/,
    ],
    aviso: 'Pede dados pessoais, como CPF ou data de nascimento. Eles só entram depois da contratação, nunca numa primeira conversa.',
  },
  {
    padroes: [
      /\b(chama|chame|chamem|me chama|chamar|manda|mande|mandem|envie|fale|falem|falar|contato|interessados?|interessadas?|dm|message|text)\b[^.\n]{0,40}\b(no privado|pelo privado|no pv|pv|inbox|na dm|via dm|direct|no direct|pelo whats ?app|no whats ?app|no zap|pelo zap|privately|on telegram|on whatsapp)\b/,
      /\b(wa\.me|api\.whatsapp\.com)\//,
    ],
    aviso: 'Pede contato no privado, sem site nem e-mail da empresa. Confirme a empresa por outro canal antes de mandar qualquer dado.',
  },
];

export function alertasDeGolpe(texto: string): string[] {
  // Mesma normalização, mas com "r$" e a pontuação que separa frases.
  const normal = texto
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase();
  return GOLPES.filter(({ padroes }) => padroes.some((p) => p.test(normal))).map(({ aviso }) => aviso);
}

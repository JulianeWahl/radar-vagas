import type { Preenchimento } from '@radar/contratos';

/** O que o radar sabe preencher. */
export type Chave =
  | 'nome'
  | 'primeiroNome'
  | 'sobrenome'
  | 'email'
  | 'telefone'
  | 'cidade'
  | 'linkedin'
  | 'github'
  | 'portfolio'
  | 'apresentacao'
  | 'motivo'
  | 'pretensao'
  | 'disponibilidade'
  | 'ingles'
  | 'curriculo';

/** O que a página diz sobre um campo. Tudo texto, para a regra ser testada sem navegador. */
export type Descritor = {
  tipo: string;
  rotulo: string;
  ariaLabel: string;
  placeholder: string;
  name: string;
  id: string;
  autocomplete: string;
};

/** "proibido": login, senha, captcha e afins. O radar nem marca esses campos. */
export type Reconhecimento = Chave | 'proibido' | null;

const PROIBIDO =
  /senha|password|passwd|captcha|\blog ?in\b|sign ?in|user ?name|usuario|one time|\botp\b|\btoken\b|2fa|codigo de (verificacao|seguranca|acesso)|verification code|security code/;
const AUTOCOMPLETE_PROIBIDO = new Set(['current-password', 'new-password', 'one-time-code', 'username']);
const AUTOCOMPLETE: Partial<Record<string, Chave>> = {
  name: 'nome',
  'given-name': 'primeiroNome',
  'family-name': 'sobrenome',
  email: 'email',
  tel: 'telefone',
  'tel-national': 'telefone',
  'address-level2': 'cidade',
  url: 'portfolio',
};

const CURRICULO = /resume|curriculo|curriculum|\bcv\b/;

type Regra = { chave: Chave; regra: RegExp; exceto?: RegExp };

// A ordem importa: "LinkedIn URL" é LinkedIn, não portfólio; "First name" não é nome completo.
const REGRAS: Regra[] = [
  { chave: 'linkedin', regra: /linked ?in/ },
  { chave: 'github', regra: /git ?hub/ },
  { chave: 'email', regra: /\be ?mail\b/ },
  { chave: 'telefone', regra: /\b(phone|telefone|celular|whatsapp|mobile|fone|tel)\b/ },
  { chave: 'primeiroNome', regra: /\b(first|given) name\b|primeiro nome|prenome|\bfname\b/ },
  { chave: 'sobrenome', regra: /\b(last|family) name\b|sobrenome|surname|ultimo nome|\blname\b/ },
  { chave: 'nome', regra: /^(seu |your |full |legal )?(nome|name)( completo)?$|nome completo|full name|your name|seu nome/ },
  // Salário atual ou anterior é outra pergunta: fica para você responder.
  {
    chave: 'pretensao',
    regra: /pretensao|salary|salario|compensation|remuneracao/,
    exceto: /atual|current|ultimo|last|previous|anterior/,
  },
  {
    chave: 'disponibilidade',
    regra:
      /disponibilidade|availability|start date|data de inicio|quando (voce )?(pode|poderia) (comecar|iniciar)|when (can|could) you start|notice period|aviso previo/,
  },
  { chave: 'cidade', regra: /\b(cidade|city|location|localizacao|localidade|municipio)\b|onde voce mora|where do you live/ },
  { chave: 'portfolio', regra: /portfolio|website|web site|site pessoal|personal site|\bblog\b/ },
  {
    chave: 'motivo',
    regra:
      /por ?que (voce )?(quer|deseja|gostaria|se interessou|se candidat)|motivo|motivacao|motivation|why (do|would) you (want|like)|why are you interested|why (this|our) (role|company|position|team)|why .*\b(join|work (at|for|with))\b/,
  },
  {
    chave: 'apresentacao',
    regra:
      /cover letter|carta de apresentacao|apresente se|apresentacao|(fale|conte) (um pouco )?sobre (voce|sua trajetoria)|tell us (a bit |a little )?about yourself|about yourself|introduce yourself|resumo profissional/,
  },
  { chave: 'ingles', regra: /\bingles\b|\benglish\b/ },
];

/** Minúsculas, sem acento e só letras, números e espaço: "E-mail *" vira "e mail". */
export function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// Só para name e id: "firstName" e "job_application[first_name]" viram "first name".
function separarPalavras(tecnico: string): string {
  return tecnico.replace(/([a-z])([A-Z])/g, '$1 $2');
}

export function reconhecerCampo(d: Descritor): Reconhecimento {
  if (d.tipo === 'password') return 'proibido';
  const visiveis = [d.rotulo, d.ariaLabel, d.placeholder].map(normalizar).filter(Boolean);
  const tecnicos = [d.name, d.id].map((t) => normalizar(separarPalavras(t))).filter(Boolean);
  const autocomplete = d.autocomplete.toLowerCase().split(/\s+/);

  if ([...visiveis, ...tecnicos].some((t) => PROIBIDO.test(t))) return 'proibido';
  if (autocomplete.some((a) => AUTOCOMPLETE_PROIBIDO.has(a))) return 'proibido';
  // Campo de arquivo só recebe o currículo quando diz que é currículo: carta e foto ficam para você.
  if (d.tipo === 'file') return [...visiveis, ...tecnicos].some((t) => CURRICULO.test(t)) ? 'curriculo' : null;

  for (const a of autocomplete) {
    const chave = AUTOCOMPLETE[a];
    if (chave) return chave;
  }
  // O que a pessoa vê vale mais que o nome técnico do campo.
  for (const textos of [visiveis, tecnicos]) {
    for (const { chave, regra, exceto } of REGRAS) {
      if (textos.some((t) => regra.test(t) && !exceto?.test(t))) return chave;
    }
  }
  if (d.tipo === 'email') return 'email';
  if (d.tipo === 'tel') return 'telefone';
  return null;
}

// As respostas do radar que têm campo próprio nos formulários. As de experiência ficam para copiar.
const PERGUNTAS_QUE_PREENCHEM: Partial<Record<string, Chave>> = {
  apresentacao: 'apresentacao',
  motivo: 'motivo',
  pretensao: 'pretensao',
  disponibilidade: 'disponibilidade',
  ingles: 'ingles',
};

/** O valor de cada chave. Dado vazio não entra: o campo fica amarelo. */
export function valoresDoPreenchimento({ contato, respostas }: Preenchimento): Map<Chave, string> {
  const valores = new Map<Chave, string>();
  const definir = (chave: Chave, valor: string | null) => {
    if (valor && valor.trim() !== '') valores.set(chave, valor.trim());
  };
  const [primeiro = '', ...resto] = contato.nome.trim().split(/\s+/);
  definir('nome', contato.nome);
  definir('primeiroNome', primeiro);
  definir('sobrenome', resto.join(' '));
  definir('email', contato.email);
  definir('telefone', contato.telefone);
  definir('cidade', contato.cidade);
  definir('linkedin', contato.linkedin);
  definir('github', contato.github);
  definir('portfolio', contato.portfolio);
  for (const { pergunta, texto } of respostas) {
    const chave = PERGUNTAS_QUE_PREENCHEM[pergunta];
    if (chave) definir(chave, texto);
  }
  return valores;
}

/** O texto que identifica a pergunta para o "Salvar no meu perfil". Nome técnico não serve: muda de site para site. */
export function perguntaDoCampo(d: Descritor): string {
  return d.rotulo || d.ariaLabel || d.placeholder;
}

/** As respostas salvas, pela pergunta normalizada: "Você tem CNH? *" e "voce tem cnh" são a mesma. */
export function respostasPorPergunta(salvas: Preenchimento['respostasSalvas']): Map<string, string> {
  return new Map(salvas.map(({ pergunta, texto }) => [normalizar(pergunta), texto]));
}

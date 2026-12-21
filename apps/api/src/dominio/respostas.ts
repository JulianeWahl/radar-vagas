import type { Experiencia, IdiomaTexto, NivelIdioma, Perfil, Resposta, TipoExperiencia } from '@radar/contratos';
import { cruzarComPerfil, textoDaVaga } from './tecnologias';

// Só usa o que está no perfil. Sem o dado, o texto fica em branco e "falta" diz o que preencher.

export type RespostaGerada = Omit<Resposta, 'editada'>;
type VagaParaResposta = { titulo: string; tags: string[]; descricao: string };
type Habilidade = Perfil['habilidades'][number];

const EXPERIENCIA = 'experiencia:';
const TITULOS: Record<string, string> = {
  apresentacao: 'Apresentação',
  motivo: 'Por que esta vaga',
  pretensao: 'Pretensão salarial',
  disponibilidade: 'Disponibilidade',
  ingles: 'Inglês',
  modelo: 'Modelo de trabalho',
  links: 'Contato e links',
};

export function tituloDaPergunta(pergunta: string): string {
  if (pergunta.startsWith(EXPERIENCIA)) return `Experiência com ${pergunta.slice(EXPERIENCIA.length)}`;
  return TITULOS[pergunta] ?? pergunta;
}

export function gerarRespostas(vaga: VagaParaResposta, perfil: Perfil, idioma: IdiomaTexto): RespostaGerada[] {
  const { pedidas, desconhecidas } = cruzarComPerfil(textoDaVaga(vaga), perfil.habilidades);
  const partes: [string, Parte][] = [
    ['apresentacao', escrito(perfil, 'apresentacao', idioma)],
    ['motivo', explicarMotivo(pedidas, perfil, idioma)],
    ...pedidas.map((h): [string, Parte] => [EXPERIENCIA + h.nome, contarExperiencia(h, perfil, idioma)]),
    ...desconhecidas.map((t): [string, Parte] => [EXPERIENCIA + t, emBranco(`${t} não está no seu perfil.`)]),
    ['pretensao', escrito(perfil, 'pretensao', idioma)],
    ['disponibilidade', escrito(perfil, 'disponibilidade', idioma)],
    ['ingles', informarIngles(perfil, idioma)],
    ['modelo', escrito(perfil, 'modeloTrabalho', idioma)],
    ['links', listarLinks(perfil, idioma)],
  ];
  return partes.map(([pergunta, parte]) => ({ pergunta, titulo: tituloDaPergunta(pergunta), ...parte }));
}

type Parte = { texto: string; falta: string | null };
const emBranco = (falta: string): Parte => ({ texto: '', falta });

const NOME_DO_IDIOMA: Record<IdiomaTexto, string> = { pt: 'português', en: 'inglês' };

type CampoEscrito = 'apresentacao' | 'pretensao' | 'disponibilidade' | 'modeloTrabalho';

// Texto da própria usuária, copiado sem mudar e sem traduzir.
function escrito(perfil: Perfil, campo: CampoEscrito, idioma: IdiomaTexto): Parte {
  const textos = { pt: perfil[`${campo}Pt`], en: perfil[`${campo}En`] };
  const texto = textos[idioma];
  if (texto) return { texto, falta: null };
  const temOutro = textos.pt ?? textos.en;
  return emBranco(
    temOutro ? `O perfil não tem este texto em ${NOME_DO_IDIOMA[idioma]}.` : 'O perfil ainda não tem este dado.',
  );
}

const TIPOS: Record<IdiomaTexto, Record<TipoExperiencia, string>> = {
  pt: {
    emprego: 'emprego',
    projeto_independente: 'projeto independente',
    projeto_pessoal: 'projeto pessoal',
    curso: 'curso',
  },
  en: {
    emprego: 'job',
    projeto_independente: 'independent project',
    projeto_pessoal: 'personal project',
    curso: 'course',
  },
};

function contarExperiencia({ nome, grupo }: Habilidade, perfil: Perfil, idioma: IdiomaTexto): Parte {
  const usos = perfil.experiencias.filter((e) => e.habilidades.includes(nome));
  if (usos.length === 0) return emBranco(`O perfil não diz onde você usou ${nome}.`);

  const soEstudou = usos.every((e) => e.tipo === 'curso');
  const abertura = {
    pt: `${soEstudou ? 'Estudei' : 'Usei'} ${nome} em:`,
    en: `I have ${soEstudou ? 'studied' : 'used'} ${nome} in:`,
  };
  const nivel = { pt: `Meu nível em ${nome} é básico. `, en: `My ${nome} level is basic. ` };
  const linhas = usos.map((uso) => descreverUso(uso, idioma));
  const semDescricao = usos.filter((e) => !descricaoEm(e, idioma)).map((e) => e.nome);

  return {
    texto: `${grupo === 'basica' ? nivel[idioma] : ''}${abertura[idioma]}\n${linhas.join('\n')}`,
    falta:
      semDescricao.length > 0
        ? `O perfil não tem a descrição em ${NOME_DO_IDIOMA[idioma]} de ${listar(semDescricao, 'pt')}.`
        : null,
  };
}

const descricaoEm = (e: Experiencia, idioma: IdiomaTexto) => (idioma === 'pt' ? e.descricaoPt : e.descricaoEn);

function descreverUso(uso: Experiencia, idioma: IdiomaTexto): string {
  const papel = idioma === 'pt' ? uso.papelPt : uso.papelEn;
  const detalhes = [TIPOS[idioma][uso.tipo], periodo(uso, idioma)].filter(Boolean).join(', ');
  const descricao = descricaoEm(uso, idioma);
  return `- ${uso.nome}${papel ? `, ${papel}` : ''} (${detalhes})${descricao ? `: ${descricao}` : ''}`;
}

// Mostra as datas informadas e nunca calcula a duração.
function periodo({ inicio, fim }: Experiencia, idioma: IdiomaTexto): string | null {
  const mes = (data: string) => data.split('-').reverse().join('/');
  if (!inicio) return null;
  if (!fim) return `${idioma === 'pt' ? 'desde' : 'since'} ${mes(inicio)}`;
  return `${mes(inicio)} ${idioma === 'pt' ? 'a' : 'to'} ${mes(fim)}`;
}

function explicarMotivo(pedidas: Habilidade[], perfil: Perfil, idioma: IdiomaTexto): Parte {
  const foco = pedidas.filter((h) => h.foco);
  const citadas = (foco.length > 0 ? foco : pedidas).map((h) => h.nome);
  const usos = perfil.experiencias
    .filter((e) => e.habilidades.some((nome) => citadas.includes(nome)))
    .map((e) => `${e.nome} (${TIPOS[idioma][e.tipo]})`);
  if (foco.length === 0 && usos.length === 0) {
    return emBranco('A vaga não cita nada que o seu perfil ligue a um interesse ou a uma experiência.');
  }

  // Com várias tecnologias, a frase não pode dizer que todas foram usadas em todos os lugares.
  const varias = citadas.length > 1;
  const nomes = listar(citadas, idioma);
  const frases = {
    pt: [
      `Esta vaga envolve ${nomes}${foco.length > 0 ? `, ${varias ? 'tecnologias' : 'tecnologia'} com que quero trabalhar` : ''}.`,
      usos.length > 0 && `Já usei ${varias ? 'uma ou mais delas' : 'essa tecnologia'} em: ${listar(usos, 'pt')}.`,
    ],
    en: [
      `This role involves ${nomes}${foco.length > 0 ? ', which I want to work with' : ''}.`,
      usos.length > 0 && `I have used ${varias ? 'one or more of them' : 'it'} in: ${listar(usos, 'en')}.`,
    ],
  };
  return { texto: frases[idioma].filter(Boolean).join(' '), falta: null };
}

const NIVEIS: Record<IdiomaTexto, Record<NivelIdioma, string>> = {
  pt: {
    basico: 'básico',
    intermediario: 'intermediário',
    avancado: 'avançado',
    fluente: 'fluente',
    nativo: 'nativo',
  },
  en: {
    basico: 'basic',
    intermediario: 'intermediate',
    avancado: 'advanced',
    fluente: 'fluent',
    nativo: 'native',
  },
};

function informarIngles(perfil: Perfil, idioma: IdiomaTexto): Parte {
  const nivel = perfil.idiomas.find((i) => /^ingl[eê]s$/i.test(i.nome))?.nivel;
  if (!nivel) return emBranco('O perfil não diz o seu nível de inglês.');
  const nome = NIVEIS[idioma][nivel];
  return { texto: idioma === 'pt' ? `Meu inglês é ${nome}.` : `My English level is ${nome}.`, falta: null };
}

function listarLinks(perfil: Perfil, idioma: IdiomaTexto): Parte {
  const campos: { pt: string; en: string; valor: string | null }[] = [
    { pt: 'E-mail', en: 'Email', valor: perfil.email },
    { pt: 'Telefone', en: 'Phone', valor: perfil.telefone },
    { pt: 'Cidade', en: 'City', valor: perfil.cidade },
    { pt: 'LinkedIn', en: 'LinkedIn', valor: perfil.linkedin },
    { pt: 'GitHub', en: 'GitHub', valor: perfil.github },
    { pt: 'Portfólio', en: 'Portfolio', valor: perfil.portfolio },
  ];
  const texto = campos.flatMap((c) => (c.valor ? [`${c[idioma]}: ${c.valor}`] : [])).join('\n');
  const faltam = campos.filter((c) => !c.valor).map((c) => c.pt);
  return { texto, falta: faltam.length > 0 ? `O perfil não tem: ${listar(faltam, 'pt')}.` : null };
}

function listar(nomes: string[], idioma: IdiomaTexto): string {
  return new Intl.ListFormat(idioma === 'pt' ? 'pt-BR' : 'en').format(nomes);
}

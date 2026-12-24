import { NOME_DO_GRUPO_AFIRMATIVO, PREFIXO_GOLPE, type Avaliacao, type GrupoAfirmativo, type Modelo, type Motivo, type Nivel, type NivelIdioma, type Perfil } from '@radar/contratos';
import {
  aceitaBrasil,
  anosPedidos,
  ficaNoExterior,
  lerGrupoAfirmativo,
  lerSalario,
  lerVisto,
  pedeAvancado,
  idiomaDoTexto,
  pedeMatricula,
  semLinks,
  separarFrases,
  type Frase,
} from './leitura';
import { alertasDeGolpe } from './localizador';
import { lerPlenoPossivel } from './pleno';
import { PESOS, type Pesos } from './pesos';
import { citaLinguagem, cruzarComPerfil, detectarTecnologias, maisCitadas, textoDaVaga } from './tecnologias';

export type VagaParaNota = {
  titulo: string;
  descricao: string;
  local: string | null;
  modelo: Modelo | null;
  niveis: Nivel[];
  tags: string[];
  resumida: boolean;
  /** Vaga colada pela usuária nunca é descartada: ela já escolheu olhar. */
  colada: boolean;
  /** Null na vaga colada: a data dela é o dia em que foi colada, não a publicação. */
  idade: { dias: number; publicada: boolean } | null;
  /** Mensagem de pessoa (Telegram ou analisada à mão): procura pedido de dinheiro, dados ou contato no privado. */
  conferirGolpe?: boolean;
};

// Estágio fica de fora: a vaga só de estágio é descartada. "Estágio ou júnior" vale pelo júnior.
const INICIAIS: Nivel[] = ['trainee', 'junior', 'inicial'];
// "Pleno I", "Pl 1", "Pleno de entrada": o primeiro degrau do pleno, com desconto menor que o do pleno.
// "Júnior/Pleno" nem chega aqui: vale pelo júnior.
const PLENO_DE_ENTRADA = /\b(?:pleno\s*(?:i|1)|pl\s*(?:i|1)|pleno de entrada|pleno inicial)(?![\p{L}\p{N}])/iu;
const NOME_DO_NIVEL: Record<Nivel, string> = {
  estagio: 'estágio',
  trainee: 'trainee',
  junior: 'júnior',
  inicial: 'inicial (early career, entry level ou graduate)',
  pleno: 'pleno',
  senior: 'sênior',
  especialista: 'especialista',
};

export function avaliarVaga(vaga: VagaParaNota, perfil: Perfil, pesos: Pesos = PESOS): Avaliacao {
  const descarte = vaga.colada ? null : motivoDeDescarte(vaga);
  if (descarte) return { nota: null, motivos: [], avisos: [], descarte, afirmativaParaVoce: null, plenoPossivel: false };

  const frases = separarFrases(vaga.descricao);
  const nivel = avaliarNivel(vaga, frases, perfil, pesos);
  const motivos = [
    { texto: 'Ponto de partida', pontos: pesos.pontoDePartida },
    ...nivel.motivos,
    ...avaliarTecnologias(vaga, perfil, pesos),
    ...avaliarLugar(vaga, frases, perfil, pesos),
    ...avaliarExperiencia(frases, perfil, pesos),
    ...avaliarIdiomas(frases, perfil, pesos),
    ...avaliarIdiomaDoAnuncio(vaga, frases, perfil, pesos),
    ...avaliarIdade(vaga, pesos),
  ];
  const soma = motivos.reduce((total, m) => total + m.pontos, 0);
  // Afirmativa para um grupo do perfil: etiqueta e prioridade no Top 10, sem mudar a nota.
  const grupo = lerGrupoAfirmativo(vaga.titulo, frases);
  const seEncaixa = grupo !== null && perfil.gruposAfirmativos.includes(grupo);
  return {
    nota: Math.min(100, Math.max(0, soma)),
    motivos,
    avisos: listarAvisos(vaga, frases, perfil, seEncaixa ? null : grupo),
    descarte: null,
    afirmativaParaVoce: seEncaixa ? `Vaga afirmativa para ${NOME_DO_GRUPO_AFIRMATIVO[grupo]}, você se encaixa` : null,
    plenoPossivel: nivel.plenoPossivel,
  };
}

function listarAvisos(vaga: VagaParaNota, frases: Frase[], perfil: Perfil, grupo: GrupoAfirmativo | null): string[] {
  const avisos = vaga.conferirGolpe ? alertasDeGolpe(vaga.descricao).map((aviso) => `${PREFIXO_GOLPE}${aviso}`) : [];
  if (vaga.resumida) avisos.push('Confira inglês e anos de experiência no site');
  if (grupo) avisos.push(`Vaga afirmativa para ${NOME_DO_GRUPO_AFIRMATIVO[grupo]}`);
  if (!vaga.niveis.includes('estagio') && pedeMatricula(frases)) avisos.push('Cita curso em andamento: confira se aceita formados');

  const local = vaga.local?.toLowerCase();
  const perto = perfil.cidadesProximas.some((cidade) => local?.includes(cidade.toLowerCase()));
  if (vaga.modelo !== 'remoto' && (vaga.modelo || local) && !perto) {
    const salario = lerSalario(vaga.descricao);
    const mudanca = vaga.modelo && local ? 'Exige mudança' : 'Pode exigir mudança';
    avisos.push(salario ? `${mudanca}. Salário: ${salario}` : `${mudanca} e não informa o salário`);
  }
  return avisos;
}

const CARGO_ALTO =
  /\b(s[eê]nior|sr|especialista|specialist|lead(?! generation)|l[ií]der|staff|principal|gerente|manager|arquitet[oa]|architect|head|cto|diretora?|director|founding|co-?founder|cofundadora?)\b/i;
// Palavras inteiras: "sales" não pode casar com "Salesforce".
const DESENVOLVIMENTO =
  /\b(devs?|desenvolv\w*|develop\w*|programad\w*|programmers?|software|engineer\w*|engenh\w*|entwickl\w*|front[ -]?end\w*|back[ -]?end\w*|full[ -]?(stack|cycle)\w*|web|mobile|ios|android)\b/i;
const OUTRA_AREA =
  /\b(business develop\w*|sales|vendas|comercial|marketing|recruit\w*|suporte|support|customer (service|success)|civil|mec[aâ]nic\w*|mechanical|el[eé]tric\w*|electrical)\b/i;

const ANALISTA_DE_SISTEMAS = /\banalista\s+(?:(?:j[uú]nior|jr)\.?\s+)?(?:de\s+)?sistemas\b/i;

function motivoDeDescarte(vaga: VagaParaNota): string | null {
  const { titulo, niveis, descricao } = vaga;
  if (niveis.includes('estagio') && !niveis.some((n) => INICIAIS.includes(n))) return 'Vaga de estágio';
  // "Júnior/Pleno/Sênior" continua valendo.
  const cargo = CARGO_ALTO.exec(titulo)?.[0];
  if (cargo && !niveis.some((n) => INICIAIS.includes(n))) return `Título de cargo alto: "${cargo}"`;

  // "Programa Trainee" não diz a área no título, então vale a descrição.
  const ehPrograma = niveis.includes('estagio') || niveis.includes('trainee');
  // O cargo às vezes é de suporte ou infraestrutura: só fica se o anúncio cita uma linguagem.
  const ehAnalistaDev =
    ANALISTA_DE_SISTEMAS.test(titulo) &&
    niveis.some((n) => INICIAIS.includes(n)) &&
    citaLinguagem(textoDaVaga(vaga));
  const citaTecnologia = (texto: string) => detectarTecnologias(texto).length > 0;
  const ehDev =
    DESENVOLVIMENTO.test(titulo) ||
    citaTecnologia(titulo) ||
    ehAnalistaDev ||
    (ehPrograma && citaTecnologia(semLinks(descricao)));
  return !ehDev || OUTRA_AREA.test(titulo) ? 'Fora de desenvolvimento' : null;
}

// Com vários níveis, vale o mais baixo: "Júnior/Pleno" aceita júnior.
function avaliarNivel(vaga: VagaParaNota, frases: Frase[], perfil: Perfil, pesos: Pesos): { motivos: Motivo[]; plenoPossivel: boolean } {
  const { niveis, titulo, descricao } = vaga;
  const so = (motivo: Motivo) => ({ motivos: [motivo], plenoPossivel: false });
  const inicial = INICIAIS.find((n) => niveis.includes(n));
  if (inicial) return so({ texto: `Nível ${NOME_DO_NIVEL[inicial]}`, pontos: pesos.nivelInicial });
  // Só chega aqui a vaga de estágio que você colou: as coletadas são descartadas antes.
  if (niveis.includes('estagio')) return so({ texto: 'Estágio: fora do que você procura', pontos: pesos.nivelEstagio });
  if (niveis.includes('pleno')) {
    const { doCatalogo } = cruzarComPerfil(textoDaVaga(vaga), perfil.habilidades);
    const possivel = lerPlenoPossivel({
      titulo,
      frases,
      anos: anosPedidos(frases),
      inglesObrigatorio: pedeAvancado(frases, 'ingles') === 'sim',
      focoNoCentro: tecnologiasCentrais(vaga).filter((t) => doCatalogo.get(t)?.foco === true),
    });
    if (possivel) return { motivos: [{ texto: possivel, pontos: pesos.nivelPlenoPossivel }], plenoPossivel: true };
    return PLENO_DE_ENTRADA.test(`${titulo}\n${descricao}`)
      ? so({ texto: 'Pleno de entrada', pontos: pesos.nivelPlenoDeEntrada })
      : so({ texto: 'Pede nível pleno', pontos: pesos.nivelPleno });
  }
  const alto = niveis[0];
  if (alto) return so({ texto: `Marcada como ${NOME_DO_NIVEL[alto]}`, pontos: pesos.nivelSenior });
  return so({ texto: 'Nível não informado', pontos: pesos.nivelNaoInformado });
}

/** O centro da vaga: o que está no título; sem isso, nas etiquetas; sem isso, o mais citado na descrição. */
function tecnologiasCentrais(vaga: VagaParaNota): string[] {
  const candidatas = [detectarTecnologias(vaga.titulo), detectarTecnologias(vaga.tags.join(', ')), maisCitadas(semLinks(vaga.descricao))];
  return candidatas.find((t) => t.length > 0) ?? [];
}

type Habilidade = Perfil['habilidades'][number];
type Centro = keyof Pesos['centradaEm'];

const EXPLICACAO: Record<Centro, string> = {
  foco: 'seu foco',
  principal: 'que você domina',
  complementar: 'complementar no seu perfil',
  basica: 'básica no seu perfil',
  desconhecida: 'fora do seu perfil',
};

function avaliarTecnologias(vaga: VagaParaNota, perfil: Perfil, pesos: Pesos): Motivo[] {
  const { pedidas, doCatalogo } = cruzarComPerfil(textoDaVaga(vaga), perfil.habilidades);
  const doGrupo = (grupo: Habilidade['grupo']) => pedidas.filter((h) => h.grupo === grupo).map((h) => h.nome);
  const principais = doGrupo('principal');
  const complementares = doGrupo('complementar');
  const motivos: Motivo[] = [];
  if (principais.length > 0) {
    motivos.push({
      texto: `Pede ${listar(principais)}, você tem`,
      pontos: limitar(principais.length, pesos.tecnologiaPrincipal),
    });
  }
  if (complementares.length > 0) {
    motivos.push({
      texto: `Cita ${listar(complementares)}, que você conhece`,
      pontos: limitar(complementares.length, pesos.tecnologiaComplementar),
    });
  }

  const noTitulo = detectarTecnologias(vaga.titulo);
  const centrais = tecnologiasCentrais(vaga);
  const classificar = (tecnologia: string): Centro => {
    const habilidade = doCatalogo.get(tecnologia);
    if (!habilidade) return 'desconhecida';
    return habilidade.foco ? 'foco' : habilidade.grupo;
  };

  // Com várias no centro, vale a melhor para o perfil: "Python / TypeScript" conta como TypeScript.
  const ordem: Centro[] = ['foco', 'principal', 'complementar', 'basica', 'desconhecida'];
  const melhor = ordem.find((centro) => centrais.some((t) => classificar(t) === centro));
  if (melhor) {
    const nomes = centrais.filter((t) => classificar(t) === melhor);
    motivos.push({ texto: `Centrada em ${listar(nomes)}, ${EXPLICACAO[melhor]}`, pontos: pesos.centradaEm[melhor] });
  }
  const faltam = noTitulo.filter((t) => classificar(t) === 'desconhecida');
  if (faltam.length > 0 && melhor !== 'desconhecida') {
    motivos.push({
      texto: `Também pede ${listar(faltam)}, fora do seu perfil`,
      pontos: pesos.outraTecnologiaDesconhecidaNoTitulo,
    });
  }
  return motivos;
}

function avaliarLugar(vaga: VagaParaNota, frases: Frase[], perfil: Perfil, pesos: Pesos): Motivo[] {
  if (vaga.modelo === 'remoto') {
    const aceita = aceitaBrasil(vaga, frases);
    if (aceita === 'sim') return [{ texto: 'Remoto e aceita o Brasil', pontos: pesos.remotoAceitaBrasil }];
    if (aceita === 'nao') return [{ texto: 'Remoto restrito a outro país', pontos: pesos.remotoRestrito }];
    return [{ texto: 'Remoto, mas confirme se aceita o Brasil', pontos: 0 }];
  }

  const onde = vaga.local ? ` em ${vaga.local}` : '';
  const modelo = { hibrido: 'Híbrido', presencial: 'Presencial' };
  const cidade = vaga.modelo ? cidadeDeInteresse(vaga.local, perfil.cidadesDeInteresse) : null;
  if (vaga.modelo && cidade) return [{ texto: `${modelo[vaga.modelo]} em ${cidade}, cidade de interesse`, pontos: pesos.cidadeDeInteresse }];
  const motivos = [{ texto: vaga.modelo ? `${modelo[vaga.modelo]}${onde}` : `Modelo não informado${onde}`, pontos: 0 }];
  if (ficaNoExterior(vaga.local)) {
    if (aceitaBrasil({ ...vaga, local: null }, frases) === 'nao') {
      motivos.push({ texto: 'Só aceita quem é do país', pontos: pesos.vistoRecusado });
    } else {
      const visto = lerVisto(frases);
      if (visto === 'recusa') motivos.push({ texto: 'Não oferece visto', pontos: pesos.vistoRecusado });
      if (visto === 'nao_informado') motivos.push({ texto: 'Visto não informado', pontos: pesos.vistoNaoInformado });
      if (visto === 'oferece') motivos.push({ texto: 'Oferece visto', pontos: 0 });
    }
  }
  return motivos;
}

const semAcento = (texto: string) => texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

/** A cidade de interesse citada no local da vaga, como "Curitiba" em "Curitiba, PR". Palavra inteira, sem acento. */
export function cidadeDeInteresse(local: string | null, cidades: readonly string[]): string | null {
  if (!local) return null;
  const onde = semAcento(local);
  return (
    cidades.find((cidade) => {
      const nome = semAcento(cidade.trim()).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return nome !== '' && new RegExp(`(^|[^\\p{L}])${nome}($|[^\\p{L}])`, 'u').test(onde);
    }) ?? null
  );
}

function avaliarExperiencia(frases: Frase[], perfil: Perfil, pesos: Pesos): Motivo[] {
  const pedidos = anosPedidos(frases);
  if (pedidos === null) return [];
  const texto = `Pede ${pedidos} ${pedidos === 1 ? 'ano' : 'anos'} de experiência`;
  if (perfil.anosExperiencia === null) return [{ texto: `${texto}; a sua não está no perfil`, pontos: 0 }];
  const acima = pedidos - perfil.anosExperiencia;
  if (acima <= 0) return [{ texto: `${texto}, você tem`, pontos: 0 }];
  return [{ texto, pontos: limitar(acima, pesos.anosAcima) }];
}

const ALTOS: NivelIdioma[] = ['avancado', 'fluente', 'nativo'];

function avaliarIdiomas(frases: Frase[], perfil: Perfil, pesos: Pesos): Motivo[] {
  const regras = [
    { chave: 'ingles', nome: 'inglês', pontos: pesos.inglesAvancado },
    { chave: 'alemao', nome: 'alemão', pontos: pesos.alemaoAvancado },
  ] as const;
  return regras.flatMap(({ chave, nome, pontos }) => {
    const exigido = pedeAvancado(frases, chave);
    if (exigido === 'nao') return [];
    const nivel = perfil.idiomas.find((i) => i.nome.toLowerCase() === nome)?.nivel;
    if (nivel && ALTOS.includes(nivel)) return [{ texto: `Pede ${nome} avançado, você tem`, pontos: 0 }];
    if (exigido === 'opcional') return [{ texto: `${nome} avançado é um diferencial`, pontos: 0 }];
    return [{ texto: `Pede ${nome} avançado`, pontos }];
  });
}

function avaliarIdiomaDoAnuncio(vaga: VagaParaNota, frases: Frase[], perfil: Perfil, pesos: Pesos): Motivo[] {
  // O resumo do velrino vem sempre em inglês, então não diz o idioma do anúncio.
  if (vaga.resumida) return [];
  const idioma = idiomaDoTexto(vaga.descricao);
  if (!idioma || idioma === 'português' || idioma === 'inglês') return [];
  // "Pede alemão avançado" já tirou pontos pelo mesmo motivo.
  if (idioma === 'alemão' && pedeAvancado(frases, 'alemao') !== 'nao') return [];
  const nivel = perfil.idiomas.find((i) => i.nome.toLowerCase() === idioma)?.nivel;
  if (nivel && ALTOS.includes(nivel)) return [{ texto: `Anúncio em ${idioma}, você tem`, pontos: 0 }];
  return [{ texto: `Anúncio em ${idioma}: provavelmente exige o idioma`, pontos: pesos.anuncioEmOutroIdioma }];
}

function avaliarIdade({ idade }: VagaParaNota, pesos: Pesos): Motivo[] {
  if (!idade) return [];
  const { dias, publicada } = idade;
  const quando = dias === 0 ? 'hoje' : dias === 1 ? 'ontem' : `há ${dias} dias`;
  const texto = `${publicada ? 'Publicada' : 'No radar desde'} ${quando}`.replace('desde há', 'há');
  const { ate7Dias, acima30Dias } = pesos.idade;
  const pontos = dias <= 7 ? ate7Dias : dias <= 30 ? 0 : acima30Dias;
  return [{ texto, pontos }];
}

function limitar(quantidade: number, { cada, maximo }: { cada: number; maximo: number }): number {
  const total = quantidade * cada;
  return maximo < 0 ? Math.max(total, maximo) : Math.min(total, maximo);
}

function listar(nomes: string[]): string {
  return new Intl.ListFormat('pt-BR').format(nomes);
}

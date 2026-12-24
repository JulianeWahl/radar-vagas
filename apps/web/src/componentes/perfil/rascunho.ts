import { BUSCAS_PADRAO, CIDADES_DE_INTERESSE_PADRAO, type BuscaRapida, type Experiencia, type Perfil } from '@radar/contratos';

// No formulário, listas simples são texto com vírgulas, e as experiências apontam para a chave da
// habilidade, não para o nome: renomear uma habilidade não quebra a ligação.
export type HabilidadeRascunho = Omit<Perfil['habilidades'][number], 'sinonimos'> & { chave: string; sinonimos: string };
export type IdiomaRascunho = Perfil['idiomas'][number] & { chave: string };
export type ExperienciaRascunho = Experiencia & { chave: string };
export type BuscaRascunho = BuscaRapida & { chave: string };

export type Rascunho = Omit<Perfil, 'cidadesProximas' | 'cidadesDeInteresse' | 'habilidades' | 'idiomas' | 'experiencias' | 'buscasRapidas'> & {
  buscasRapidas: BuscaRascunho[];
  cidadesProximas: string;
  cidadesDeInteresse: string;
  habilidades: HabilidadeRascunho[];
  idiomas: IdiomaRascunho[];
  experiencias: ExperienciaRascunho[];
};

/** Mensagem por id de campo, como "habilidades.0.nome". */
export type Erros = Partial<Record<string, string>>;

export const PERFIL_VAZIO: Perfil = {
  nome: '',
  email: null,
  telefone: null,
  cidade: null,
  linkedin: null,
  github: null,
  portfolio: null,
  anosExperiencia: null,
  cursoConcluido: false,
  priorizarBrasil: false,
  buscasRapidas: null,
  cidadesProximas: [],
  cidadesDeInteresse: [...CIDADES_DE_INTERESSE_PADRAO],
  gruposAfirmativos: [],
  apresentacaoPt: null,
  apresentacaoEn: null,
  pretensaoPt: null,
  pretensaoEn: null,
  disponibilidadePt: null,
  disponibilidadeEn: null,
  modeloTrabalhoPt: null,
  modeloTrabalhoEn: null,
  habilidades: [],
  idiomas: [],
  experiencias: [],
};

const novaChave = () => crypto.randomUUID();

export const novaHabilidade = (): HabilidadeRascunho => ({
  chave: novaChave(),
  nome: '',
  sinonimos: '',
  grupo: 'complementar',
  foco: false,
});

export const novaBusca = (): BuscaRascunho => ({ chave: novaChave(), nome: '', site: 'linkedin_vagas', termos: '' });

/** As buscas padrão, prontas para o formulário. */
export const buscasPadrao = (): BuscaRascunho[] => BUSCAS_PADRAO.map((b) => ({ ...b, chave: novaChave() }));

export const novoIdioma = (): IdiomaRascunho => ({ chave: novaChave(), nome: '', nivel: 'basico' });

export const novaExperiencia = (): ExperienciaRascunho => ({
  chave: novaChave(),
  tipo: 'projeto_pessoal',
  nome: '',
  papelPt: null,
  papelEn: null,
  inicio: null,
  fim: null,
  descricaoPt: null,
  descricaoEn: null,
  habilidades: [],
});

export function paraRascunho(perfil: Perfil): Rascunho {
  const habilidades = perfil.habilidades.map((h) => ({ ...h, chave: novaChave(), sinonimos: h.sinonimos.join(', ') }));
  const chaves = new Map(habilidades.map((h) => [h.nome, h.chave]));
  return {
    ...perfil,
    cidadesProximas: perfil.cidadesProximas.join(', '),
    cidadesDeInteresse: perfil.cidadesDeInteresse.join(', '),
    habilidades,
    idiomas: perfil.idiomas.map((i) => ({ ...i, chave: novaChave() })),
    buscasRapidas: perfil.buscasRapidas ? perfil.buscasRapidas.map((b) => ({ ...b, chave: novaChave() })) : buscasPadrao(),
    experiencias: perfil.experiencias.map((e) => ({
      ...e,
      chave: novaChave(),
      habilidades: e.habilidades.flatMap((nome) => chaves.get(nome) ?? []),
    })),
  };
}

/** O resultado ainda precisa passar pelo esquema. */
export function paraPerfil(rascunho: Rascunho): Perfil {
  const nomes = new Map(rascunho.habilidades.map((h) => [h.chave, h.nome.trim()]));
  return {
    ...rascunho,
    cidadesProximas: separar(rascunho.cidadesProximas),
    cidadesDeInteresse: separar(rascunho.cidadesDeInteresse),
    habilidades: rascunho.habilidades.map((h) => ({ ...h, sinonimos: separar(h.sinonimos) })),
    buscasRapidas: buscasParaGravar(rascunho.buscasRapidas),
    experiencias: rascunho.experiencias.map((e) => ({
      ...e,
      // Uma habilidade removida ou ainda sem nome sai da lista. A sem nome já tem o próprio erro.
      habilidades: e.habilidades.flatMap((chave) => nomes.get(chave) || []),
    })),
  };
}

const separar = (texto: string) =>
  texto
    .split(',')
    .map((parte) => parte.trim())
    .filter(Boolean);

/** Um erro no segundo sinônimo aparece no campo dos sinônimos. */
export function agruparErros(problemas: { path: PropertyKey[]; message: string }[]): Erros {
  const erros: Erros = {};
  for (const { path, message } of problemas) {
    const campo = path.map(String).join('.').replace(/(cidadesProximas|cidadesDeInteresse|sinonimos)\.\d+$/, '$1');
    erros[campo] ??= message;
  }
  return erros;
}

/** Igual à lista padrão, grava null: o perfil continua "nas buscas padrão" e recebe as melhorias dela. */
function buscasParaGravar(itens: BuscaRascunho[]): BuscaRapida[] | null {
  const buscas = itens.map(({ nome, site, termos }) => ({ nome, site, termos }));
  return JSON.stringify(buscas) === JSON.stringify(BUSCAS_PADRAO) ? null : buscas;
}

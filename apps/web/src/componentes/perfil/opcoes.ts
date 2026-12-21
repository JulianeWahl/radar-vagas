import type { GrupoHabilidade, NivelIdioma, TipoExperiencia } from '@radar/contratos';

export const GRUPOS: Record<GrupoHabilidade, string> = {
  principal: 'Principal',
  complementar: 'Complementar',
  basica: 'Básica',
};

export const NIVEIS: Record<NivelIdioma, string> = {
  basico: 'Básico',
  intermediario: 'Intermediário',
  avancado: 'Avançado',
  fluente: 'Fluente',
  nativo: 'Nativo',
};

export const TIPOS: Record<TipoExperiencia, string> = {
  emprego: 'Emprego',
  projeto_independente: 'Projeto independente',
  projeto_pessoal: 'Projeto pessoal',
  curso: 'Curso',
};

export const NOS_DOIS_IDIOMAS = [
  { sufixo: 'Pt', nome: 'em português', lang: 'pt-BR' },
  { sufixo: 'En', nome: 'em inglês', lang: 'en' },
] as const;

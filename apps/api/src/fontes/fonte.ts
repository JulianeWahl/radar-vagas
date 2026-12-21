import type { Modelo, Nivel } from '@radar/contratos';

export type VagaColetada = {
  idExterno: string;
  url: string;
  urlCandidatura: string | null;
  titulo: string;
  empresa: string | null;
  local: string | null;
  modelo: Modelo | null;
  niveis: Nivel[];
  tags: string[];
  descricao: string;
  resumida: boolean;
  publicadaEm: Date | null;
};

export type Busca = {
  vagas: VagaColetada[];
  /** Falso quando a fonte tem mais vagas do que foi lido: as que faltam não estão encerradas. */
  completa: boolean;
};

export interface FonteDeVagas {
  readonly id: string;
  buscar(): Promise<Busca>;
}

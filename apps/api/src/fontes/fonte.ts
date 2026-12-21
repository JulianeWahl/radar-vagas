import type { Modelo, Nivel } from '@radar/contratos';

export type VagaColetada = {
  idExterno: string;
  url: string;
  titulo: string;
  empresa: string | null;
  local: string | null;
  modelo: Modelo | null;
  niveis: Nivel[];
  tags: string[];
  descricao: string;
  publicadaEm: Date | null;
};

export interface FonteDeVagas {
  readonly id: string;
  buscar(): Promise<VagaColetada[]>;
}

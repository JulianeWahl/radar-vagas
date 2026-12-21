import {
  esquemaCandidatura,
  esquemaListaCandidaturas,
  esquemaResultadoLocalizador,
  type Autorizacao,
  type Candidatura,
  type Cobranca,
  type ListaCandidaturas,
  type MudancaStatus,
  type ResultadoLocalizador,
} from '@radar/contratos';
import { chamar } from './cliente';

export const autorizar = (vagaId: number, autorizacao: Autorizacao): Promise<Candidatura> =>
  chamar('POST', `/api/vagas/${vagaId}/autorizar`, esquemaCandidatura, autorizacao);

export const listarCandidaturas = (parametros: URLSearchParams): Promise<ListaCandidaturas> =>
  chamar('GET', `/api/candidaturas?${parametros}`, esquemaListaCandidaturas);

export const buscarCandidatura = (id: string): Promise<Candidatura> =>
  chamar('GET', `/api/candidaturas/${encodeURIComponent(id)}`, esquemaCandidatura);

export const mudarStatus = (id: number, mudanca: MudancaStatus): Promise<Candidatura> =>
  chamar('POST', `/api/candidaturas/${id}/status`, esquemaCandidatura, mudanca);

export const registrarCobranca = (id: number, cobranca: Cobranca): Promise<Candidatura> =>
  chamar('POST', `/api/candidaturas/${id}/cobrancas`, esquemaCandidatura, cobranca);

export const salvarAnotacoes = (id: number, anotacoes: string): Promise<Candidatura> =>
  chamar('PATCH', `/api/candidaturas/${id}`, esquemaCandidatura, { anotacoes });

export const localizar = (texto: string): Promise<ResultadoLocalizador> =>
  chamar('POST', '/api/localizador', esquemaResultadoLocalizador, { texto });

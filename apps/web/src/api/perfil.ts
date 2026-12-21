import {
  esquemaCurriculo,
  esquemaCurriculos,
  esquemaPerfilSalvo,
  esquemaRespostaPerfil,
  type Curriculo,
  type Curriculos,
  type IdiomaTexto,
  type Perfil,
  type PerfilSalvo,
} from '@radar/contratos';
import { chamar } from './cliente';

export const lerPerfil = (): Promise<{ perfil: Perfil | null }> => chamar('GET', '/api/perfil', esquemaRespostaPerfil);

export const salvarPerfil = (perfil: Perfil): Promise<PerfilSalvo> =>
  chamar('PUT', '/api/perfil', esquemaPerfilSalvo, perfil);

export const listarCurriculos = (): Promise<Curriculos> => chamar('GET', '/api/curriculos', esquemaCurriculos);

export const enviarCurriculo = ({ arquivo, idioma }: { arquivo: File; idioma: IdiomaTexto }): Promise<Curriculo> =>
  chamar('POST', `/api/curriculos?${new URLSearchParams({ nome: arquivo.name, idioma })}`, esquemaCurriculo, arquivo);

export const apagarCurriculo = (id: number): Promise<Curriculo> =>
  chamar('DELETE', `/api/curriculos/${id}`, esquemaCurriculo);

export const linkDoCurriculo = (id: number): string => `/api/curriculos/${id}/arquivo`;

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
import { DEMO } from '../demo/modo';
import { chamar } from './cliente';

export const lerPerfil = (): Promise<{ perfil: Perfil | null }> => chamar('GET', '/api/perfil', esquemaRespostaPerfil);

export const salvarPerfil = (perfil: Perfil): Promise<PerfilSalvo> =>
  chamar('PUT', '/api/perfil', esquemaPerfilSalvo, perfil);

export const listarCurriculos = (): Promise<Curriculos> => chamar('GET', '/api/curriculos', esquemaCurriculos);

export const enviarCurriculo = ({ arquivo, idioma }: { arquivo: File; idioma: IdiomaTexto }): Promise<Curriculo> =>
  chamar('POST', `/api/curriculos?${new URLSearchParams({ nome: arquivo.name, idioma })}`, esquemaCurriculo, arquivo);

export const apagarCurriculo = (id: number): Promise<Curriculo> =>
  chamar('DELETE', `/api/curriculos/${id}`, esquemaCurriculo);

// Na demonstração, o PDF fictício fica em publico-demo/.
export const linkDoCurriculo = (id: number): string => (DEMO ? '/curriculo-juliane-demo.pdf' : `/api/curriculos/${id}/arquivo`);

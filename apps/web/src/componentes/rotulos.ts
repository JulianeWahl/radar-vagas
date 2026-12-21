import { PAIS_NAO_INFORMADO, type Modelo } from '@radar/contratos';

export const NOME_DO_MODELO: Record<Modelo, string> = {
  remoto: 'Remoto',
  hibrido: 'Híbrido',
  presencial: 'Presencial',
};

const FONTES: Record<string, string> = {
  frontendbr: 'frontendbr/vagas',
  'backend-br': 'backend-br/vagas',
  manual: 'Adicionada por você',
};

// Uma fonte nova aparece com o próprio id até ganhar um nome aqui.
export const nomeDaFonte = (fonte: string): string => FONTES[fonte] ?? fonte;

export const nomeDoPais = (pais: string): string => (pais === PAIS_NAO_INFORMADO ? 'Não informado' : pais);

export const formatarData = (iso: string): string => new Intl.DateTimeFormat('pt-BR').format(new Date(iso));

export const formatarPontos = (pontos: number): string => (pontos > 0 ? `+${pontos}` : String(pontos));

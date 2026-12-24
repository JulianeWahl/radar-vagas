import { nomeDoQuadro, PAIS_NAO_INFORMADO, type IdiomaTexto, type Modelo, type Nivel, type Status } from '@radar/contratos';

export const NOME_DO_IDIOMA: Record<IdiomaTexto, string> = { pt: 'Português', en: 'Inglês' };

export const NOME_DO_STATUS: Record<Status, string> = {
  autorizada: 'Falta enviar',
  enviada: 'Enviada',
  respondeu: 'Respondeu',
  teste: 'Teste',
  entrevista: 'Entrevista',
  oferta: 'Oferta',
  recusada: 'Recusada',
  encerrada: 'Encerrada',
};

export const NOME_DO_MODELO: Record<Modelo, string> = {
  remoto: 'Remoto',
  hibrido: 'Híbrido',
  presencial: 'Presencial',
};

export const NOME_DO_NIVEL: Record<Nivel, string> = {
  estagio: 'Estágio',
  trainee: 'Trainee',
  junior: 'Júnior',
  inicial: 'Inicial',
  pleno: 'Pleno',
  senior: 'Sênior',
  especialista: 'Especialista',
};

const FONTES: Record<string, string> = {
  frontendbr: 'GitHub · frontendbr/vagas',
  'backend-br': 'GitHub · backend-br/vagas',
  pydevbr: 'GitHub · pydevbr/vagas',
  'react-brasil': 'GitHub · react-brasil/vagas',
  velrino: 'GitHub · velrino/jobs',
  manual: 'Adicionada por você',
  demo: 'Demonstração',
  indeed: 'Indeed',
  linkedin: 'LinkedIn',
  gupy: 'Gupy',
  programathor: 'ProgramaThor',
  coodesh: 'Coodesh',
  remotar: 'Remotar',
  email: 'Alertas por e-mail',
  telegram: 'Telegram',
  discord: 'Discord',
  analisada: 'Analisada à mão',
};

// Uma fonte nova aparece com o próprio id até ganhar um nome aqui.
export const nomeDaFonte = (fonte: string): string => FONTES[fonte] ?? nomeDoQuadro(fonte) ?? fonte;

export const nomeDoPais = (pais: string): string => (pais === PAIS_NAO_INFORMADO ? 'Não informado' : pais);

export const formatarData = (iso: string): string => new Intl.DateTimeFormat('pt-BR').format(new Date(iso));

/** "hoje", "ontem" ou "há 5 dias", pelo calendário e não por blocos de 24 horas. */
export function tempoDesde(iso: string, agora = new Date()): string {
  const dia = (data: Date) => Date.UTC(data.getFullYear(), data.getMonth(), data.getDate());
  const dias = Math.round((dia(agora) - dia(new Date(iso))) / 86_400_000);
  if (dias <= 0) return 'hoje';
  return dias === 1 ? 'ontem' : `há ${dias} dias`;
}

export const formatarPontos = (pontos: number): string => (pontos > 0 ? `+${pontos}` : String(pontos));

export type Faixa = 'alta' | 'media' | 'baixa';

/** A faixa da nota: muda a cor do anel e vai escrita junto, para não depender só da cor. */
export function faixaDaNota(nota: number): { faixa: Faixa; nome: string } {
  if (nota >= 80) return { faixa: 'alta', nome: 'ótima' };
  if (nota >= 60) return { faixa: 'media', nome: 'boa' };
  return { faixa: 'baixa', nome: 'baixa' };
}

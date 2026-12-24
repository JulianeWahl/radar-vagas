import { createHash } from 'node:crypto';
import { detectarModelo, detectarNiveis } from '../../dominio/classificacao';
import { chaveDoCargo } from '../../dominio/repetidas';
import type { VagaColetada } from '../fonte';
import { lerAlertaGupy } from './gupy';
import { lerAlertaIndeed, type VagaDoAlerta } from './indeed';
import { lerAlertaLinkedin } from './linkedin';
import { lerEmail } from './mime';

type Leitor = (texto: string, recebidoEm: Date) => VagaDoAlerta[] | null;

// Para incluir uma fonte: escreva o leitor a partir de uma amostra real e troque o null aqui.
// remetentes: só estes endereços entram na busca do Gmail. O LinkedIn manda muitos outros e-mails (mensagens,
// notificações), que apareceriam como "não reconhecidos".
const SITES: Record<string, { dominio: string; leitor: Leitor | null; remetentes?: string[] }> = {
  indeed: { dominio: 'indeed.com', leitor: lerAlertaIndeed },
  linkedin: { dominio: 'linkedin.com', leitor: lerAlertaLinkedin, remetentes: ['jobalerts-noreply@linkedin.com', 'jobs-noreply@linkedin.com'] },
  // Escrito sem amostra real (o radar não acessa a Gupy): formato diferente fica como "não reconhecido".
  gupy: { dominio: 'gupy.io', leitor: lerAlertaGupy },
  programathor: { dominio: 'programathor.com.br', leitor: null },
  coodesh: { dominio: 'coodesh.com', leitor: null },
  remotar: { dominio: 'remotar.com.br', leitor: null },
};

/** Os alertas chegam por encaminhamento automático, que mantém o remetente original no From. */
export const BUSCA_DE_ALERTAS = `from:(${Object.values(SITES)
  .flatMap(({ dominio, remetentes }) => remetentes ?? [dominio])
  .join(' OR ')}) newer_than:30d`;

export type AlertaLido = {
  fonte: string | null;
  /** Só o domínio do remetente. */
  remetente: string;
  assunto: string;
  recebidoEm: Date;
  /** null quando o formato não foi reconhecido: nada é inventado. */
  vagas: VagaColetada[] | null;
};

export function dominioDoRemetente(remetente: string): string {
  return /@([\w.-]+)/.exec(remetente)?.[1]?.toLowerCase() ?? '';
}

export function fonteDoDominio(dominio: string): string | null {
  return Object.keys(SITES).find((fonte) => {
    const site = SITES[fonte]?.dominio ?? '';
    return dominio === site || dominio.endsWith(`.${site}`);
  }) ?? null;
}

/** A mesma vaga em dois alertas do mesmo site gera o mesmo id, sem depender do link de rastreio, que muda. */
function idDaVaga(vaga: VagaDoAlerta): string {
  const base = `${chaveDoCargo(vaga.empresa, vaga.titulo) ?? vaga.titulo}|${vaga.local ?? ''}`;
  return createHash('sha256').update(base).digest('hex').slice(0, 24);
}

function paraColetada(vaga: VagaDoAlerta): VagaColetada {
  return {
    idExterno: idDaVaga(vaga),
    url: vaga.url,
    urlCandidatura: null,
    titulo: vaga.titulo,
    empresa: vaga.empresa,
    local: vaga.local,
    modelo: detectarModelo(vaga.titulo, vaga.local ?? '', vaga.trecho),
    niveis: detectarNiveis(vaga.titulo),
    tags: [],
    descricao: vaga.trecho,
    resumida: true,
    publicadaEm: vaga.publicadaEm,
  };
}

export function interpretarAlerta(bruto: Buffer, agora = new Date()): AlertaLido {
  const email = lerEmail(bruto);
  const remetente = dominioDoRemetente(email.cabecalhos.get('from') ?? '');
  const fonte = fonteDoDominio(remetente);
  const data = new Date(email.cabecalhos.get('date') ?? '');
  const recebidoEm = Number.isNaN(data.getTime()) ? agora : data;
  const leitor = fonte ? SITES[fonte]?.leitor : null;
  const texto = email.partes.find((parte) => parte.tipo === 'text/plain')?.texto ?? '';
  const vagas = leitor ? leitor(texto, recebidoEm) : null;
  return {
    fonte,
    remetente,
    assunto: (email.cabecalhos.get('subject') ?? '').slice(0, 300),
    recebidoEm,
    vagas: vagas?.map(paraColetada) ?? null,
  };
}

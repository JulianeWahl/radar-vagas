import { normalizarLink } from '../../dominio/link';
import type { VagaDoAlerta } from './indeed';

/** O link de uma vaga do LinkedIn, com ou sem o "/comm/" dos e-mails. A busca "Ver todas as vagas" não é vaga. */
const LINK_DA_VAGA = /https?:\/\/(?:[\w-]+\.)?linkedin\.com\/(?:comm\/)?jobs\/view\/[^\s<>()"]+/i;
const SEPARADOR = /^[-–—_=*]{5,}$/;
/** Selos que o LinkedIn põe entre o local e o link: vão para o trecho, não viram empresa nem local. */
const SELO =
  /^(?:candidatura simplificada|easy apply|recrutando ativamente|actively recruiting|promovida|promoted|novo|new|esta empresa está contratando|this company is hiring|candidate-se com .*|apply with .*|\d+ (?:conex|ex-alun|connection|alumni|candidat|applicant)|.*\b(?:conexão|conexões|connection|ex-alunos?|alumni|candidaturas?|applicants?)\b.*|(?:r\$|us\$|€|\$).*|.*\/(?:mês|mes|ano|hora|hr|month|year|hour)\b.*)$/i;
/** "Ver vaga:" ou "Visualizar vaga:" (o formato real de dezembro de 2026), antes do link ou sozinho na linha de cima. */
const ROTULO_DO_LINK = /^(?:ver vaga|visualizar vaga|view job)\s*:?$/i;
/** Cabeçalho do alerta, antes da primeira vaga. */
const CABECALHO = /alerta de vaga|job alert|novas vagas|new jobs|correspond|match your|suas preferências|your preferences/i;

/**
 * Lê a parte em texto do alerta de vagas do LinkedIn. Cada vaga é um bloco com o título, a empresa e o local,
 * talvez selos ("Candidatura simplificada", "3 conexões"), e uma linha "Ver vaga: link" (ou "View job: link").
 * Devolve null se nenhum bloco tiver esse formato: nada é inventado.
 */
export function lerAlertaLinkedin(texto: string, recebidoEm: Date): VagaDoAlerta[] | null {
  const vagas: VagaDoAlerta[] = [];
  const vistas = new Set<string>();
  let bloco: string[] = [];

  for (const bruta of texto.replace(/\r\n/g, '\n').split('\n')) {
    const linha = bruta.replace(/[\u200b\u00a0]/g, ' ').trim();
    if (SEPARADOR.test(linha)) {
      bloco = [];
      continue;
    }
    const link = LINK_DA_VAGA.exec(linha)?.[0];
    if (!link) {
      if (linha && !ROTULO_DO_LINK.test(linha)) bloco.push(linha);
      continue;
    }
    const antesDoLink = linha.slice(0, linha.indexOf(link)).trim();
    if (antesDoLink && !ROTULO_DO_LINK.test(antesDoLink)) bloco.push(antesDoLink);
    const vaga = montar(bloco, link, recebidoEm);
    bloco = [];
    if (vaga && !vistas.has(vaga.url)) {
      vistas.add(vaga.url);
      vagas.push(vaga);
    }
  }
  return vagas.length > 0 ? vagas : null;
}

function montar(linhas: string[], link: string, recebidoEm: Date): VagaDoAlerta | null {
  if (!URL.canParse(link)) return null;
  const dados = linhas.filter((l) => !SELO.test(l) && !CABECALHO.test(l));
  const selos = linhas.filter((l) => SELO.test(l));
  // Título, empresa e local são as três últimas linhas do bloco: o cabeçalho, quando vem junto, fica antes.
  const [titulo, empresa, local] = dados.length >= 3 ? dados.slice(-3) : [dados[0], dados[1], undefined];
  if (!titulo || !empresa) return null;
  return {
    titulo,
    empresa,
    local: local ?? null,
    // Sem o rastreio: o mesmo anúncio em dois alertas tem o mesmo endereço.
    url: normalizarLink(link),
    trecho: [`${titulo} na ${empresa}${local ? `, ${local}` : ''}.`, ...selos].join('\n'),
    // O alerta é diário: a vaga é do dia em que ele chegou.
    publicadaEm: recebidoEm,
  };
}

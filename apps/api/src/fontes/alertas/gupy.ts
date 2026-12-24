import { normalizarLink } from '../../dominio/link';
import type { VagaDoAlerta } from './indeed';

/**
 * O link de uma vaga da Gupy: a página de carreiras da empresa (empresa.gupy.io/jobs/123) ou o portal
 * (portal.gupy.io/job/...). A busca do portal e a página inicial da empresa não são vaga.
 */
const LINK_DA_VAGA = /https?:\/\/[\w-]+\.gupy\.io\/(?:jobs?|vagas?)\/[^\s<>()"\]]+/i;
const SEPARADOR = /^[-–—_=*]{5,}$/;
/** Botões e rótulos que vêm antes do link, sozinhos na linha. */
const ROTULO_DO_LINK = /^(?:ver vaga|ver detalhes|saiba mais|candidatar-se|candidate-se|quero me candidatar|acessar vaga|view job|apply)\s*:?\s*[([]?$/i;
/** Linhas que descrevem a vaga (modelo, contrato, data): vão para o trecho, não viram empresa nem local. */
const DETALHE =
  /^(?:remot[oa]|h[ií]brid[oa]|presencial|efetivo|clt|pj|est[aá]gio|tempor[aá]ri[oa]|banco de talentos|vaga afirmativa.*|publicada .*|publicado .*|.*\b(?:dias?|horas?) atr[aá]s\b.*|(?:r\$|us\$).*)$/i;
/** Cabeçalho e rodapé do alerta. */
const CABECALHO = /alerta|vagas? (?:para você|que combinam|recomendadas|novas?)|novas oportunidades|olá|ola,|oi,|gupy|confira|encontramos|seu perfil|suas preferências/i;

/**
 * Lê a parte em texto do alerta de vagas da Gupy. Cada vaga é um bloco com o título, a empresa e talvez o local
 * e o modelo, seguido do link da vaga (na mesma linha ou depois de "Ver vaga"). Devolve null se nenhum bloco
 * tiver esse formato: o e-mail fica como não reconhecido e nada é inventado.
 */
export function lerAlertaGupy(texto: string, recebidoEm: Date): VagaDoAlerta[] | null {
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
    const antesDoLink = linha.slice(0, linha.indexOf(link)).replace(/[([<:\s]+$/, '').trim();
    if (antesDoLink && !ROTULO_DO_LINK.test(antesDoLink)) bloco.push(antesDoLink);
    const limpo = link.replace(/[).,;\]]+$/, '');
    if (!URL.canParse(limpo)) {
      bloco = [];
      continue;
    }
    const url = normalizarLink(limpo);
    // O mesmo anúncio costuma vir duas vezes: no título e no botão. Vale o primeiro, que tem o bloco.
    if (vistas.has(url)) {
      bloco = [];
      continue;
    }
    const vaga = montar(bloco, url, recebidoEm);
    bloco = [];
    if (vaga) {
      vistas.add(url);
      vagas.push(vaga);
    }
  }
  return vagas.length > 0 ? vagas : null;
}

function montar(linhas: string[], url: string, recebidoEm: Date): VagaDoAlerta | null {
  const dados = linhas.filter((l) => !DETALHE.test(l) && !CABECALHO.test(l));
  const detalhes = linhas.filter((l) => DETALHE.test(l));
  // Título, empresa e local são as três últimas linhas do bloco: o cabeçalho, quando vem junto, fica antes.
  const [titulo, empresa, local] = dados.length >= 3 ? dados.slice(-3) : [dados[0], dados[1], undefined];
  if (!titulo || !empresa) return null;
  return {
    titulo,
    empresa,
    local: local ?? null,
    url,
    trecho: [`${titulo} na ${empresa}${local ? `, ${local}` : ''}.`, ...detalhes].join('\n'),
    // O alerta é diário: a vaga é do dia em que ele chegou.
    publicadaEm: recebidoEm,
  };
}

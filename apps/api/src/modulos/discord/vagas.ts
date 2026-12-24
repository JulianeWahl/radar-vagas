import { detectarModelo, detectarNiveis } from '../../dominio/classificacao';
import { extrairVagas } from '../../dominio/extrair';
import { normalizarLink } from '../../dominio/link';
import type { VagaColetada } from '../../fontes/fonte';
import type { ComponenteDoDiscord, MensagemDoDiscord } from './cliente';

const TEXTO = 10;
const BOTAO = 2;

/** "<:nivel:123> **Nível:** Júnior" ou "**Requisitos desejáveis:** ...": o rótulo e o valor. */
const LINHA_DE_CAMPO = /^(?:<a?:\w+:\d+>\s*)?\*\*([^*]+?):?\*\*:?\s*(.+)$/;
const EMOJI_DO_DISCORD = /<a?:\w+:\d+>\s*/g;

type Botao = { rotulo: string; url: string };

/**
 * As vagas de uma mensagem do canal. A mensagem do Vaguinhas é um container: "# título", a descrição,
 * linhas "**Nível:** ...", "**Tecnologias:** ...", "**Modelo:** ...", "**Local:** ..." e os botões
 * "Link da vaga" e "Empresa X". O link da vaga é a chave: a mesma vaga postada de novo não repete.
 * Uma mensagem comum, escrita por alguém, passa pela mesma leitura do Telegram, e só vale se tiver link.
 */
export function vagasDaMensagemDoDiscord(mensagem: MensagemDoDiscord): VagaColetada[] {
  const textos = [...textosDosComponentes(mensagem.components), ...textosDosEmbeds(mensagem)];
  const botoes = botoesDeLink(mensagem.components);
  const linkDaVaga = botoes.find((b) => /vaga|job|candidat|apply/i.test(b.rotulo))?.url ?? mensagem.embeds.find((e) => e.url)?.url ?? null;
  const publicadaEm = new Date(mensagem.timestamp);

  if (textos.length > 0 && linkDaVaga && URL.canParse(linkDaVaga)) {
    return [doVaguinhas(textos, botoes, normalizarLink(linkDaVaga), publicadaEm)];
  }
  if (mensagem.content.trim() === '') return [];
  // Sem link não há como abrir a vaga nem chave para não repetir: a mensagem fica de fora.
  return extrairVagas(mensagem.content).flatMap((vaga) => (vaga.link ? [{ ...vaga, link: vaga.link }] : [])).map((vaga) => ({
    idExterno: vaga.link,
    url: vaga.link,
    urlCandidatura: vaga.link,
    titulo: vaga.titulo,
    empresa: vaga.empresa,
    local: vaga.local,
    modelo: vaga.modelo,
    niveis: vaga.niveis,
    tags: [],
    descricao: vaga.descricao,
    resumida: true,
    publicadaEm,
  }));
}

function doVaguinhas(textos: string[], botoes: Botao[], link: string, publicadaEm: Date): VagaColetada {
  const linhas = textos.flatMap((t) => t.split('\n')).map((l) => l.trim()).filter(Boolean);
  const campos = new Map<string, string>();
  const corpo: string[] = [];
  let titulo: string | null = null;
  for (const linha of linhas) {
    // "-# Saiba mais sobre o vaguinhas" é o rodapé do bot, não da vaga.
    if (linha.startsWith('-# ')) continue;
    const cabecalho = /^#{1,3}\s+(.+)$/.exec(linha);
    if (cabecalho && titulo === null) {
      titulo = cabecalho[1]?.trim() ?? null;
      continue;
    }
    const campo = LINHA_DE_CAMPO.exec(linha);
    if (campo?.[1] && campo[2]) campos.set(normalizarRotulo(campo[1]), campo[2].trim());
    corpo.push(linha.replace(EMOJI_DO_DISCORD, '').replace(/\*\*/g, ''));
  }

  const empresa = botoes.find((b) => /^empresa\b/i.test(b.rotulo))?.rotulo.replace(/^empresa\s*/i, '').trim() || null;
  const nivel = campos.get('nivel') ?? '';
  const modelo = campos.get('modelo') ?? '';
  const local = campos.get('local') ?? null;
  const tecnologias = (campos.get('tecnologias') ?? '')
    .replace(/\.$/, '')
    .split(/\s*[,;]\s*/)
    .filter(Boolean)
    .slice(0, 20);
  const nome = titulo ?? corpo[0] ?? 'Vaga do Discord';

  return {
    idExterno: link,
    url: link,
    urlCandidatura: link,
    titulo: nome.slice(0, 200),
    empresa,
    local,
    modelo: detectarModelo(modelo, local ?? '', nome),
    niveis: detectarNiveis(`${nivel} ${nome}`),
    tags: tecnologias,
    descricao: [nome, empresa ? `Empresa: ${empresa}` : null, ...corpo].filter(Boolean).join('\n'),
    // O bot corta a descrição em 1.200 caracteres: a nota é parcial.
    resumida: true,
    publicadaEm,
  };
}

function normalizarRotulo(rotulo: string): string {
  return rotulo
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z ]/g, '')
    .trim();
}

function textosDosComponentes(componentes: ComponenteDoDiscord[]): string[] {
  return componentes.flatMap((c) => [
    ...(c.type === TEXTO && c.content ? [c.content] : []),
    ...textosDosComponentes(c.components ?? []),
    ...(c.accessory ? textosDosComponentes([c.accessory]) : []),
  ]);
}

function botoesDeLink(componentes: ComponenteDoDiscord[]): Botao[] {
  return componentes.flatMap((c) => [
    ...(c.type === BOTAO && c.url && /^https?:\/\//i.test(c.url) ? [{ rotulo: c.label ?? '', url: c.url }] : []),
    ...botoesDeLink(c.components ?? []),
    ...(c.accessory ? botoesDeLink([c.accessory]) : []),
  ]);
}

function textosDosEmbeds(mensagem: MensagemDoDiscord): string[] {
  return mensagem.embeds.flatMap((e) => [
    ...(e.title ? [`# ${e.title}`] : []),
    ...(e.description ? [e.description] : []),
    ...(e.fields ?? []).map((f) => `**${f.name}:** ${f.value}`),
  ]);
}

/** Sem o Message Content Intent, a mensagem de outro bot chega sem texto, sem embeds e sem componentes. */
export function semConteudo(mensagem: MensagemDoDiscord): boolean {
  return mensagem.content.trim() === '' && mensagem.embeds.length === 0 && mensagem.components.length === 0;
}

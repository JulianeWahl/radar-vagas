import type { Nivel } from '@radar/contratos';
import { detectarModelo, detectarNiveis } from '../dominio/classificacao';
import { limparTexto } from '../dominio/texto';
import { buscarTexto, ErroFonte } from '../infra/http';
import type { FonteDeVagas, VagaColetada } from './fonte';

/** RSS público, listado pelo próprio site. O robots.txt só fecha /admin/, /user/, /users/ e /company/. */
export const URL_DO_RSS = 'https://programathor.com.br/jobs.rss';

// O feed guarda alguns anúncios antigos fixados (há itens de anos atrás). Esses não são vaga nova.
const DIAS_MAXIMOS = 60;

const NIVEL_DA_HASHTAG: Record<string, Nivel> = {
  estagio: 'estagio',
  trainee: 'trainee',
  junior: 'junior',
  pleno: 'pleno',
  senior: 'senior',
  especialista: 'especialista',
};

/**
 * Lê só o RSS, nunca as páginas das vagas. O feed traz as ~30 vagas mais recentes, então a busca nunca é
 * "completa": uma vaga que saiu do feed foi empurrada por outras mais novas, não necessariamente encerrada.
 */
export const fonteProgramaThor: FonteDeVagas = {
  id: 'programathor',
  async buscar() {
    const xml = await buscarTexto(URL_DO_RSS, { cabecalhos: { Accept: 'application/rss+xml, application/xml' } });
    return { vagas: lerRss(xml), completa: false };
  },
};

export function lerRss(xml: string, agora = new Date()): VagaColetada[] {
  if (!/<rss[\s>]/.test(xml)) {
    throw new ErroFonte('formato', 'A fonte não respondeu com um RSS. O endereço ou o formato pode ter mudado.');
  }
  const limite = agora.getTime() - DIAS_MAXIMOS * 24 * 60 * 60 * 1000;
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].flatMap(([, item = '']) => {
    const vaga = converter(item);
    return vaga && (vaga.publicadaEm?.getTime() ?? 0) >= limite ? [vaga] : [];
  });
}

function converter(item: string): VagaColetada | null {
  const tituloCompleto = campo(item, 'title');
  const link = campo(item, 'link');
  const id = /\/jobs\/(\d+)/.exec(link)?.[1];
  if (!tituloCompleto || !id) return null;

  // "Vaga: Desenvolvedor(a) Full Stack Júnior #Júnior #Full Stack": as hashtags são nível e área.
  const [cabeca = '', ...hashtags] = tituloCompleto.replace(/^Vaga:\s*/i, '').split(/\s+#/);
  const titulo = cabeca.trim();
  const tags = hashtags.map((h) => h.trim()).filter(Boolean);
  const daHashtag = tags.flatMap((tag) => NIVEL_DA_HASHTAG[semAcento(tag).toLowerCase()] ?? []);
  // O texto do feed é a apresentação da empresa, em markdown; os negritos só atrapalham a leitura.
  const descricao = limparTexto(campo(item, 'description').replace(/\*\*/g, ''));
  const data = new Date(campo(item, 'pubDate'));

  return {
    idExterno: id,
    url: semRastreio(link),
    urlCandidatura: null,
    titulo,
    empresa: null,
    local: null,
    modelo: detectarModelo(titulo, descricao),
    niveis: [...new Set([...daHashtag, ...detectarNiveis(titulo)])],
    tags,
    descricao,
    resumida: true,
    publicadaEm: Number.isNaN(data.getTime()) ? null : data,
  };
}

function campo(item: string, nome: string): string {
  const bruto = new RegExp(`<${nome}>([\\s\\S]*?)</${nome}>`).exec(item)?.[1] ?? '';
  const cdata = /^\s*<!\[CDATA\[([\s\S]*)\]\]>\s*$/.exec(bruto);
  return (cdata ? (cdata[1] ?? '') : decodificar(bruto)).trim();
}

function decodificar(texto: string): string {
  return texto
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n: string) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

/** O link do feed vem em http e com utm_*; a vaga é a mesma sem eles. */
function semRastreio(link: string): string {
  const url = new URL(link);
  url.protocol = 'https:';
  for (const chave of [...url.searchParams.keys()]) {
    if (chave.startsWith('utm_')) url.searchParams.delete(chave);
  }
  return url.toString();
}

function semAcento(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '');
}

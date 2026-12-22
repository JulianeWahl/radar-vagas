// Salva um alerta de cada fonte em dados/amostras/, para escrever os leitores a partir do formato real.
// Mostra só contagens: nenhum endereço, assunto ou conteúdo aparece no terminal.
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { lerEmail } from '../fontes/alertas/mime';
import { carregarConfig } from '../infra/config';
import { criarArquivosGmail } from '../modulos/gmail/arquivos';
import { clienteGoogle } from '../modulos/gmail/google';
import { criarServicoGmail } from '../modulos/gmail/servico';

const SITES = {
  linkedin: 'linkedin.com',
  indeed: 'indeed.com',
  gupy: 'gupy.io',
  programathor: 'programathor.com.br',
  coodesh: 'coodesh.com',
  remotar: 'remotar.com.br',
} as const;
type Site = keyof typeof SITES;
const MAXIMO = 100;

const config = carregarConfig();
const pastaDados = resolve(import.meta.dirname, '../../../../dados');
const gmail = criarServicoGmail({
  arquivos: criarArquivosGmail(pastaDados),
  google: clienteGoogle,
  redirectUri: `http://127.0.0.1:${config.portaSite}/api/gmail/retorno`,
  contaEsperada: config.contaGmail,
});

function siteDoRemetente(remetente: string): Site | null {
  const dominio = /@([\w.-]+)/.exec(remetente)?.[1]?.toLowerCase() ?? '';
  return (Object.keys(SITES) as Site[]).find((site) => dominio === SITES[site] || dominio.endsWith(`.${SITES[site]}`)) ?? null;
}

/**
 * Encaminhado à mão, o remetente original só aparece no bloco "Forwarded message" do texto.
 * Procurar o site no texto todo não serve: newsletters citam linkedin.com no rodapé.
 */
function siteDoEncaminhado(texto: string): Site | null {
  const bloco = /(?:forwarded message|mensagem encaminhada|begin forwarded message)[\s\S]{0,600}/i.exec(texto)?.[0];
  const remetente = bloco ? /(?:from|de)\s*:[^\n]*/i.exec(bloco)?.[0] : undefined;
  return remetente ? siteDoRemetente(remetente) : null;
}

const token = await gmail.tokenDeAcesso();
const ids = await clienteGoogle.listarMensagens(token, 'newer_than:120d -in:sent -in:chats', MAXIMO);
const pasta = join(pastaDados, 'amostras');
await mkdir(pasta, { recursive: true });

const contagem = new Map<Site, { total: number; remetenteOriginal: number; salva: boolean }>();
let semSite = 0;
for (const id of ids) {
  const bruto = await clienteGoogle.lerMensagemBruta(token, id);
  const email = lerEmail(bruto);
  const peloRemetente = siteDoRemetente(email.cabecalhos.get('from') ?? '');
  const site = peloRemetente ?? siteDoEncaminhado(email.partes.map((parte) => parte.texto).join('\n'));
  if (!site) {
    semSite++;
    continue;
  }
  const dados = contagem.get(site) ?? { total: 0, remetenteOriginal: 0, salva: false };
  dados.total++;
  if (peloRemetente) dados.remetenteOriginal++;
  if (!dados.salva) {
    await writeFile(join(pasta, `${site}.eml`), bruto);
    dados.salva = true;
  }
  contagem.set(site, dados);
}

console.log(`E-mails lidos: ${ids.length} (no máximo ${MAXIMO}, dos últimos 120 dias).`);
for (const site of Object.keys(SITES) as Site[]) {
  const dados = contagem.get(site);
  console.log(
    dados
      ? `${site}: ${dados.total} e-mail(s), ${dados.remetenteOriginal} com o site no From. Amostra em dados/amostras/${site}.eml`
      : `${site}: nenhum e-mail`,
  );
}
console.log(`Sem site reconhecido: ${semSite}.`);

/** Um e-mail decodificado: cabeçalhos com nome em minúsculas e as partes de texto já em UTF-8. */
export type EmailLido = {
  cabecalhos: Map<string, string>;
  partes: { tipo: string; texto: string }[];
};

const DECODIFICAVEIS = new Set(['utf-8', 'utf8', 'iso-8859-1', 'latin1', 'windows-1252', 'us-ascii']);

function separarCabecalhos(bruto: string): { cabecalhos: Map<string, string>; corpo: string } {
  const fim = bruto.search(/\r?\n\r?\n/);
  const topo = fim === -1 ? bruto : bruto.slice(0, fim);
  const corpo = fim === -1 ? '' : bruto.slice(fim).replace(/^\r?\n\r?\n/, '');
  const cabecalhos = new Map<string, string>();
  // Uma linha que começa com espaço continua o cabeçalho de cima.
  for (const linha of topo.replace(/\r?\n[ \t]+/g, ' ').split(/\r?\n/)) {
    const doisPontos = linha.indexOf(':');
    if (doisPontos <= 0) continue;
    const nome = linha.slice(0, doisPontos).trim().toLowerCase();
    // Repetido, como Received, vale o primeiro: é o mais recente.
    if (!cabecalhos.has(nome)) cabecalhos.set(nome, linha.slice(doisPontos + 1).trim());
  }
  return { cabecalhos, corpo };
}

function parametro(cabecalho: string, nome: string): string | null {
  const achado = new RegExp(`${nome}\\s*=\\s*(?:"([^"]*)"|([^;\\s]+))`, 'i').exec(cabecalho);
  return achado ? (achado[1] ?? achado[2] ?? null) : null;
}

function decodificarBytes(bytes: Buffer, charset: string): string {
  const nome = charset.toLowerCase();
  return new TextDecoder(DECODIFICAVEIS.has(nome) ? nome : 'utf-8').decode(bytes);
}

function quotedPrintable(texto: string): Buffer {
  const semQuebras = texto.replace(/=\r?\n/g, '');
  const bytes: number[] = [];
  for (let i = 0; i < semQuebras.length; i++) {
    const hex = semQuebras.slice(i + 1, i + 3);
    if (semQuebras[i] === '=' && /^[0-9A-Fa-f]{2}$/.test(hex)) {
      bytes.push(parseInt(hex, 16));
      i += 2;
    } else {
      bytes.push(semQuebras.charCodeAt(i) & 0xff);
    }
  }
  return Buffer.from(bytes);
}

/** Assunto e remetente podem vir como =?UTF-8?B?...?= ou =?UTF-8?Q?...?=. */
export function decodificarCabecalho(valor: string): string {
  return valor
    .replace(/\?=\s+=\?/g, '?==?')
    .replace(/=\?([^?]+)\?([BbQq])\?([^?]*)\?=/g, (_trecho, charset: string, codificacao: string, conteudo: string) => {
      const bytes =
        codificacao.toUpperCase() === 'B' ? Buffer.from(conteudo, 'base64') : quotedPrintable(conteudo.replace(/_/g, ' '));
      return decodificarBytes(bytes, charset);
    });
}

function lerParte(bruto: string, partes: EmailLido['partes'], profundidade: number): void {
  const { cabecalhos, corpo } = separarCabecalhos(bruto);
  const tipoCompleto = cabecalhos.get('content-type') ?? 'text/plain';
  const tipo = tipoCompleto.split(';')[0]?.trim().toLowerCase() ?? 'text/plain';
  const fronteira = parametro(tipoCompleto, 'boundary');

  if (tipo.startsWith('multipart/') && fronteira && profundidade < 10) {
    const pedacos = corpo.split(`--${fronteira}`);
    // O primeiro pedaço é o preâmbulo e o último começa com "--".
    for (const pedaco of pedacos.slice(1)) {
      if (pedaco.startsWith('--')) break;
      lerParte(pedaco.replace(/^\r?\n/, ''), partes, profundidade + 1);
    }
    return;
  }
  // Um e-mail encaminhado como anexo traz outro e-mail inteiro dentro.
  if (tipo === 'message/rfc822' && profundidade < 10) {
    lerParte(corpo, partes, profundidade + 1);
    return;
  }
  if (!tipo.startsWith('text/')) return;

  const codificacao = (cabecalhos.get('content-transfer-encoding') ?? '').toLowerCase();
  const charset = parametro(tipoCompleto, 'charset') ?? 'utf-8';
  const bytes =
    codificacao === 'base64'
      ? Buffer.from(corpo.replace(/\s+/g, ''), 'base64')
      : codificacao === 'quoted-printable'
        ? quotedPrintable(corpo)
        : Buffer.from(corpo, 'latin1');
  partes.push({ tipo, texto: decodificarBytes(bytes, charset) });
}

/** O bruto chega como bytes: lido como latin1, cada byte vira um caractere e nada se perde antes de decodificar. */
export function lerEmail(bruto: Buffer): EmailLido {
  const texto = bruto.toString('latin1');
  const { cabecalhos } = separarCabecalhos(texto);
  const decodificados = new Map([...cabecalhos].map(([nome, valor]) => [nome, decodificarCabecalho(valor)]));
  const partes: EmailLido['partes'] = [];
  lerParte(texto, partes, 0);
  return { cabecalhos: decodificados, partes };
}

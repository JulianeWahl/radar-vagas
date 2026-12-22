export type VagaDoAlerta = {
  titulo: string;
  empresa: string | null;
  local: string | null;
  url: string;
  /** Salário, selos e o trecho do anúncio, como vieram no e-mail. */
  trecho: string;
  publicadaEm: Date;
};

const IDADE = /^(?:recém publicada|publicada hoje|hoje|há (\d+)\+? dias?|há mais de (\d+) dias)$/i;
const UM_DIA_MS = 24 * 60 * 60 * 1000;

function linkSeguro(texto: string): string | null {
  try {
    const url = new URL(texto);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null;
  } catch {
    // Não é um endereço: o bloco não é uma vaga.
    return null;
  }
}

/**
 * Lê a parte em texto do alerta do Indeed. Cada vaga é um bloco: título, "Empresa - Local", linhas opcionais
 * (salário, selos, trecho), a idade e o link. Devolve null se nenhum bloco tiver esse formato.
 */
export function lerAlertaIndeed(texto: string, recebidoEm: Date): VagaDoAlerta[] | null {
  const vagas: VagaDoAlerta[] = [];
  for (const bloco of texto.replace(/\r\n/g, '\n').split(/\n\s*\n/)) {
    const linhas = bloco
      .split('\n')
      .map((linha) => linha.replace(/[\u200b\u00a0]/g, ' ').trim())
      .filter(Boolean);
    if (linhas.length < 4) continue;
    const url = linkSeguro(linhas.at(-1) ?? '');
    const idade = IDADE.exec(linhas.at(-2) ?? '');
    if (!url || !idade) continue;

    const [titulo = '', empresaELocal = ''] = linhas;
    // O nome da empresa pode ter hífen; o local vem depois do último " - ".
    const separador = empresaELocal.lastIndexOf(' - ');
    const empresa = (separador === -1 ? empresaELocal : empresaELocal.slice(0, separador)).trim();
    const local = separador === -1 ? null : empresaELocal.slice(separador + 3).trim() || null;
    const dias = Number(idade[1] ?? idade[2] ?? 0);

    vagas.push({
      titulo,
      empresa: empresa || null,
      local,
      url,
      trecho: linhas.slice(2, -2).join('\n'),
      publicadaEm: new Date(recebidoEm.getTime() - dias * UM_DIA_MS),
    });
  }
  return vagas.length > 0 ? vagas : null;
}

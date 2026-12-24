import type { Coleta } from '@radar/contratos';
import type { TomDoAviso } from './ui/Aviso';
import { formatarData, nomeDaFonte } from './rotulos';

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** O aviso curto depois de uma busca: "12 vagas novas de 3 fontes", mais as falhas, se houver. */
export function resumoDaColeta(coletas: Coleta[]): { tom: TomDoAviso; texto: string } {
  const novas = coletas.reduce((soma, c) => soma + c.novas, 0);
  const comNovas = coletas.filter((c) => c.novas > 0).length;
  const falhas = coletas.filter((c) => c.resultado === 'falha').length;
  const avisos = coletas.filter((c) => c.resultado === 'sucesso' && c.aviso !== null).length;
  const partes = [
    novas > 0 ? `${plural(novas, 'vaga nova', 'vagas novas')} de ${plural(comNovas, 'fonte', 'fontes')}.` : 'Nenhuma vaga nova.',
  ];
  if (falhas > 0) partes.push(`${plural(falhas, 'fonte falhou', 'fontes falharam')}.`);
  if (avisos > 0) partes.push(`${plural(avisos, 'fonte pede', 'fontes pedem')} atenção.`);
  return { tom: falhas > 0 || avisos > 0 ? 'alerta' : novas > 0 ? 'sucesso' : 'info', texto: partes.join(' ') };
}

/** Uma linha por fonte, para o "Ver detalhes". */
export function descreverColeta(coleta: Coleta): string {
  const { fonte, terminadaEm, resultado, erro, aviso, novas, atualizadas } = coleta;
  const nome = nomeDaFonte(fonte);
  if (resultado === 'falha') {
    return `${nome} falhou em ${formatarData(terminadaEm)}. ${erro ?? 'Erro desconhecido.'} As vagas desta fonte podem estar desatualizadas.`;
  }
  const resumo =
    novas + atualizadas === 0
      ? `${nome}: nada novo.`
      : `${nome}: ${plural(novas, 'nova', 'novas')}, ${plural(atualizadas, 'atualizada', 'atualizadas')}.`;
  return aviso ? `${resumo} ${aviso}` : resumo;
}

/** As fontes com problema primeiro, depois as que trouxeram vagas novas, depois o resto, cada grupo por nome. */
export function ordenarColetas(coletas: Coleta[]): Coleta[] {
  const peso = (c: Coleta) => (c.resultado === 'falha' ? 0 : c.aviso ? 1 : c.novas > 0 ? 2 : 3);
  return [...coletas].sort((a, b) => peso(a) - peso(b) || nomeDaFonte(a.fonte).localeCompare(nomeDaFonte(b.fonte), 'pt-BR'));
}

/**
 * As coletas que terminaram depois da última vista. Na primeira consulta (`desde` nulo), nada é novo:
 * o que já estava feito quando a tela abriu não vira aviso.
 */
export function coletasDepoisDe(coletas: Coleta[], desde: string | null): { novas: Coleta[]; ate: string | null } {
  const ate = coletas.reduce<string | null>((maior, c) => (maior === null || c.terminadaEm > maior ? c.terminadaEm : maior), desde);
  return { novas: desde === null ? [] : coletas.filter((c) => c.terminadaEm > desde), ate };
}

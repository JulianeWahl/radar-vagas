import {
  esquemaEstadoSincronizacao,
  esquemaResultadoDeExportacao,
  esquemaResultadoDeImportacao,
  type EstadoSincronizacao,
  type PedidoDeExportacao,
  type PedidoDeImportacao,
  type ResultadoDeExportacao,
  type ResultadoDeImportacao,
} from '@radar/contratos';
import { chamar } from './cliente';

export const buscarSincronizacao = (): Promise<EstadoSincronizacao> => chamar('GET', '/api/sincronizacao', esquemaEstadoSincronizacao);

export const exportarDados = (pedido: PedidoDeExportacao): Promise<ResultadoDeExportacao> =>
  chamar('POST', '/api/sincronizacao/exportar', esquemaResultadoDeExportacao, pedido);

export const importarDados = (pedido: PedidoDeImportacao): Promise<ResultadoDeImportacao> =>
  chamar('POST', '/api/sincronizacao/importar', esquemaResultadoDeImportacao, pedido);

/** O arquivo escolhido, em base64, para ir no JSON. */
export function lerComoBase64(arquivo: File): Promise<string> {
  return new Promise((resolver, rejeitar) => {
    const leitor = new FileReader();
    leitor.onload = () => {
      if (typeof leitor.result === 'string') resolver(leitor.result.replace(/^data:[^,]*,/, ''));
      else rejeitar(new Error('Não foi possível ler o arquivo escolhido.'));
    };
    leitor.onerror = () => rejeitar(new Error('Não foi possível ler o arquivo escolhido.'));
    leitor.readAsDataURL(arquivo);
  });
}

/** Entrega o pacote ao navegador como download, sem passar por nenhum servidor. */
export function baixarPacote(nome: string, base64: string): void {
  const bytes = Uint8Array.from(atob(base64), (letra) => letra.charCodeAt(0));
  const endereco = URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' }));
  const link = document.createElement('a');
  link.href = endereco;
  link.download = nome;
  link.click();
  setTimeout(() => URL.revokeObjectURL(endereco), 1000);
}

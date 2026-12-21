import { esquemaSaude, type Saude } from '@radar/contratos';

export async function buscarSaude(): Promise<Saude> {
  const resposta = await fetch('/saude', { signal: AbortSignal.timeout(8000) });
  // 503 também traz um corpo válido: a API está de pé e o banco não.
  if (!resposta.ok && resposta.status !== 503) {
    throw new Error(`A API respondeu com o status ${resposta.status}.`);
  }
  return esquemaSaude.parse(await resposta.json());
}

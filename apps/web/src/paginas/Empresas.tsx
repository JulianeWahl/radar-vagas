import type { EmpresaNaLista } from '@radar/contratos';
import { useQuery } from '@tanstack/react-query';
import { listarEmpresas } from '../api/empresas';
import { mensagemDoErro } from '../componentes/estilos';
import { formatarData } from '../componentes/rotulos';

/** Agrupa por cidade, na ordem em que a cidade aparece no arquivo. */
function porCidade(empresas: EmpresaNaLista[]): [string, EmpresaNaLista[]][] {
  const grupos = new Map<string, EmpresaNaLista[]>();
  for (const empresa of empresas) grupos.set(empresa.cidade, [...(grupos.get(empresa.cidade) ?? []), empresa]);
  return [...grupos];
}

function resumoDasCandidaturas({ candidaturas, ultimaCandidatura }: EmpresaNaLista): string {
  if (ultimaCandidatura === null) return 'Nenhuma candidatura ainda.';
  const quantas = candidaturas === 1 ? '1 candidatura' : `${candidaturas} candidaturas`;
  return `${quantas}, a última em ${formatarData(ultimaCandidatura)}.`;
}

export function Empresas() {
  const empresas = useQuery({ queryKey: ['empresas'], queryFn: listarEmpresas });

  return (
    <>
      <title>Empresas para acompanhar - Radar de Vagas</title>
      <h1 className="text-2xl font-semibold">Empresas para acompanhar</h1>
      <p className="mt-2 text-texto-suave">
        Estas empresas não entram na coleta: abra a página de carreiras de cada uma. A lista vem de dois arquivos: <code>empresas.json</code>,
        na raiz do projeto, e <code>dados/empresas-acompanhadas.json</code>, onde entram as que você acompanha pelo botão da vaga. O
        segundo fica fora do Git.
      </p>
      <div aria-live="polite" className="mt-4">
        {empresas.isPending && <p>Carregando as empresas...</p>}
        {empresas.isError && <p className="text-perigo">{mensagemDoErro(empresas.error)}</p>}
        {empresas.isSuccess && empresas.data.length === 0 && <p>A lista está vazia. Inclua empresas no empresas.json.</p>}
      </div>
      {empresas.isSuccess &&
        porCidade(empresas.data).map(([cidade, lista]) => (
          <section key={cidade} aria-labelledby={`cidade-${cidade}`} className="mt-6">
            <h2 id={`cidade-${cidade}`} className="text-xl font-semibold">
              {cidade} <span className="text-base font-normal text-texto-suave">({lista.length})</span>
            </h2>
            <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {lista.map((empresa) => (
                <li key={empresa.empresa} className="rounded-campo border border-borda bg-superficie p-4">
                  <p className="font-medium">{empresa.empresa}</p>
                  <p className="text-sm text-texto-suave">Publica em: {empresa.ondePublica}</p>
                  <p className="mt-1 text-sm">
                    {resumoDasCandidaturas(empresa)}
                  </p>
                  {empresa.observacao && <p className="mt-1 text-sm text-texto-suave">{empresa.observacao}</p>}
                  {empresa.link ? (
                    <a
                      href={empresa.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 inline-block text-destaque underline underline-offset-4"
                    >
                      Página de carreiras<span className="sr-only"> da {empresa.empresa} (nova aba)</span>
                    </a>
                  ) : (
                    <p className="mt-2 text-sm text-texto-suave">Sem link de carreiras ainda.</p>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))}
    </>
  );
}

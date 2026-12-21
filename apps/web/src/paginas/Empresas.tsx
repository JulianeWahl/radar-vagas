import type { Empresa } from '@radar/contratos';
import { useQuery } from '@tanstack/react-query';
import { listarEmpresas } from '../api/empresas';
import { mensagemDoErro } from '../componentes/estilos';

/** Agrupa por cidade, na ordem em que a cidade aparece no arquivo. */
function porCidade(empresas: Empresa[]): [string, Empresa[]][] {
  const grupos = new Map<string, Empresa[]>();
  for (const empresa of empresas) grupos.set(empresa.cidade, [...(grupos.get(empresa.cidade) ?? []), empresa]);
  return [...grupos];
}

export function Empresas() {
  const empresas = useQuery({ queryKey: ['empresas'], queryFn: listarEmpresas });

  return (
    <>
      <title>Empresas para acompanhar - Radar de Vagas</title>
      <h1 className="text-2xl font-semibold">Empresas para acompanhar</h1>
      <p className="mt-2 text-texto-suave">
        Estas empresas não entram na coleta: abra a página de carreiras de cada uma. Para mudar a lista, edite o arquivo{' '}
        <code>empresas.json</code> na raiz do projeto.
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
                <li key={empresa.empresa} className="rounded border border-borda bg-superficie p-4">
                  <p className="font-medium">{empresa.empresa}</p>
                  <p className="text-sm text-texto-suave">Publica em: {empresa.ondePublica}</p>
                  {empresa.observacao && <p className="mt-1 text-sm">{empresa.observacao}</p>}
                  <a
                    href={empresa.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-block text-destaque underline underline-offset-4"
                  >
                    Página de carreiras<span className="sr-only"> da {empresa.empresa} (nova aba)</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ))}
    </>
  );
}

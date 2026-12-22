import type { EmpresaNaLista } from '@radar/contratos';
import { useQuery } from '@tanstack/react-query';
import { listarEmpresas } from '../api/empresas';
import { mensagemDoErro } from '../componentes/mensagemDoErro';
import { formatarData } from '../componentes/rotulos';
import { Building2 } from 'lucide-react';
import { Aviso } from '../componentes/ui/Aviso';
import { Badge } from '../componentes/ui/Badge';
import { CabecalhoPagina } from '../componentes/ui/CabecalhoPagina';
import { Cartao } from '../componentes/ui/Cartao';
import { Esqueleto } from '../componentes/ui/Esqueleto';
import { EstadoVazio } from '../componentes/ui/EstadoVazio';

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
      <CabecalhoPagina
        titulo="Empresas para acompanhar"
        descricao={
          <>
        Estas empresas não entram na coleta: abra a página de carreiras de cada uma. A lista vem de dois arquivos: <code>empresas.json</code>,
        na raiz do projeto, e <code>dados/empresas-acompanhadas.json</code>, onde entram as que você acompanha pelo botão da vaga. O
        segundo fica fora do Git.
          </>
        }
      />
      <div aria-live="polite">
        {empresas.isPending && <Esqueleto rotulo="Carregando as empresas..." forma="linhas" quantidade={6} />}
        {empresas.isError && <Aviso tom="perigo">{mensagemDoErro(empresas.error)}</Aviso>}
        {empresas.isSuccess && empresas.data.length === 0 && (
          <EstadoVazio icone={Building2} titulo="A lista está vazia.">
            Inclua empresas no empresas.json.
          </EstadoVazio>
        )}
      </div>
      {empresas.isSuccess &&
        porCidade(empresas.data).map(([cidade, lista]) => (
          <section key={cidade} aria-labelledby={`cidade-${cidade}`} className="mt-8 first-of-type:mt-0">
            <h2 id={`cidade-${cidade}`} className="text-xl font-semibold">
              {cidade} <span className="text-base font-normal text-texto-suave">({lista.length})</span>
            </h2>
            <ul className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {lista.map((empresa) => (
                <li key={empresa.empresa}>
                  <Cartao className="h-full">
                  <p className="font-titulo text-lg font-semibold">{empresa.empresa}</p>
                  <p className="mt-1">
                    <Badge>Publica em: {empresa.ondePublica}</Badge>
                  </p>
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
                  </Cartao>
                </li>
              ))}
            </ul>
          </section>
        ))}
    </>
  );
}

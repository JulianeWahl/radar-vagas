import type { EmpresaNaLista } from '@radar/contratos';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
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

function VagasAbertas({ empresa }: { empresa: EmpresaNaLista }) {
  const titulo = empresa.soTecnologia ? 'Vagas abertas de tecnologia' : 'Vagas abertas';
  return (
    <div className="mt-3 border-t border-borda pt-2">
      <p className="text-sm font-semibold">
        {titulo} {empresa.totalDeVagas > 0 && <span className="font-normal text-texto-suave">({empresa.totalDeVagas})</span>}
      </p>
      {empresa.vagas.length === 0 ? (
        <p className="text-sm text-texto-suave">Nenhuma no radar agora.</p>
      ) : (
        <ul className="mt-1 space-y-1 text-sm">
          {empresa.vagas.map((vaga) => (
            <li key={vaga.id}>
              <Link to={`/vagas/${vaga.id}`} className="text-destaque underline underline-offset-4">
                {vaga.titulo}
              </Link>{' '}
              <span className="text-texto-suave">
                · entrou em {formatarData(vaga.criadaEm)}
                {vaga.nota !== null && ` · nota ${vaga.nota}`}
              </span>
            </li>
          ))}
        </ul>
      )}
      {empresa.totalDeVagas > empresa.vagas.length && (
        <p className="mt-1 text-xs text-texto-suave">
          Mostrando as {empresa.vagas.length} mais novas de {empresa.totalDeVagas}.
        </p>
      )}
      {empresa.ultimaVagaVistaEm && (
        <p className="mt-1 text-xs text-texto-suave">Última vaga vista numa coleta em {formatarData(empresa.ultimaVagaVistaEm)}.</p>
      )}
    </div>
  );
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
        Cada empresa mostra as vagas abertas que já estão no radar (vindas das fontes, dos alertas por e-mail ou de Analisar vaga); para
        ver todas, abra a página de carreiras. A lista vem de dois arquivos: <code>empresas.json</code>,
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
                  <VagasAbertas empresa={empresa} />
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

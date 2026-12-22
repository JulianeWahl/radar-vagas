import type { Candidatura as CandidaturaContrato } from '@radar/contratos';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';
import { buscarCandidatura } from '../api/candidaturas';
import { linkDoCurriculo } from '../api/perfil';
import { Andamento } from '../componentes/candidatura/Andamento';
import { Anotacoes } from '../componentes/candidatura/Anotacoes';
import { AvisoDeCobranca, Etiqueta } from '../componentes/candidatura/Etiqueta';
import { AcompanharEmpresa } from '../componentes/AcompanharEmpresa';
import { LinhaDoTempo } from '../componentes/candidatura/LinhaDoTempo';
import { RespostasEnviadas } from '../componentes/candidatura/RespostasEnviadas';
import { mensagemDoErro } from '../componentes/mensagemDoErro';
import { formatarData, NOME_DO_IDIOMA, NOME_DO_MODELO } from '../componentes/rotulos';
import { ArrowLeft } from 'lucide-react';
import { Aviso } from '../componentes/ui/Aviso';
import { CabecalhoPagina } from '../componentes/ui/CabecalhoPagina';
import { Cartao } from '../componentes/ui/Cartao';
import { Esqueleto } from '../componentes/ui/Esqueleto';

export function Candidatura() {
  const { id = '' } = useParams();
  const cliente = useQueryClient();
  const consulta = useQuery({ queryKey: ['candidatura', id], queryFn: () => buscarCandidatura(id) });
  const atualizar = (nova: CandidaturaContrato) => {
    cliente.setQueryData(['candidatura', id], nova);
    void cliente.invalidateQueries({ queryKey: ['candidaturas'] });
  };
  const candidatura = consulta.data;

  return (
    <>
      <title>{`${candidatura?.cargo ?? 'Candidatura'} - Radar de Vagas`}</title>
      <Link to="/candidaturas" className="inline-flex items-center gap-1.5 font-medium text-destaque underline underline-offset-4">
        <ArrowLeft aria-hidden="true" className="size-4" />
        Voltar para as candidaturas
      </Link>
      <div aria-live="polite">
        {consulta.isPending && (
          <div className="mt-6">
            <Esqueleto rotulo="Carregando a candidatura..." forma="linhas" quantidade={6} />
          </div>
        )}
        {consulta.isError && (
          <Aviso tom="perigo" className="mt-4">
            {mensagemDoErro(consulta.error)}
          </Aviso>
        )}
      </div>

      {candidatura && (
        <>
          <div className="mt-4">
            <CabecalhoPagina titulo={candidatura.cargo} acoes={<Etiqueta status={candidatura.status} />}>
              <p className="mt-1 text-texto-suave">
                {candidatura.empresa ?? 'Empresa não informada'}. Autorizada em {formatarData(candidatura.autorizadaEm)}
                {candidatura.enviadaEm && `, enviada em ${formatarData(candidatura.enviadaEm)}`}.
              </p>
            </CabecalhoPagina>
          </div>
          <AcompanharEmpresa vagaId={candidatura.vagaId} empresa={candidatura.empresa} />
          {candidatura.cobrar && <AvisoDeCobranca dias={candidatura.diasSemNovidade} />}

          <Andamento candidatura={candidatura} aoMudar={atualizar} />

          <div className="mt-8 grid items-start gap-6 lg:grid-cols-2">
            <Cartao como="section" aria-labelledby="respostas-enviadas" className="min-w-0">
              <h2 id="respostas-enviadas" className="text-xl font-semibold">
                Respostas
              </h2>
              <RespostasEnviadas copia={candidatura.respostas} />
              {candidatura.preenchimento && (
                <section aria-labelledby="formulario-enviado" className="mt-8">
                  <h2 id="formulario-enviado" className="text-xl font-semibold">
                    Formulário enviado
                  </h2>
                  <p className="text-sm text-texto-suave">Como estava quando você clicou em Enviei no painel da extensão.</p>
                  {candidatura.preenchimento.length === 0 ? (
                    <p className="mt-2">A extensão não achou campos preenchidos na página.</p>
                  ) : (
                    <dl className="mt-3 grid gap-3">
                      {candidatura.preenchimento.map((campo, indice) => (
                        <div key={indice}>
                          <dt className="font-medium wrap-anywhere">{campo.rotulo}</dt>
                          <dd className="whitespace-pre-line wrap-anywhere text-texto-suave">{campo.valor}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </section>
              )}
            </Cartao>

            <Cartao className="grid content-start gap-8">
              <section aria-labelledby="curriculo-usado">
                <h2 id="curriculo-usado" className="text-xl font-semibold">
                  Currículo
                </h2>
                <p className="mt-1">
                  <a href={linkDoCurriculo(candidatura.curriculo.id)} className="text-destaque underline wrap-anywhere">
                    {candidatura.curriculo.nome}
                  </a>{' '}
                  ({NOME_DO_IDIOMA[candidatura.curriculo.idioma]}, {candidatura.curriculo.formato.toUpperCase()})
                </p>
              </section>

              <section aria-labelledby="anotacoes">
                <h2 id="anotacoes" className="mb-2 text-xl font-semibold">
                  Anotações
                </h2>
                <Anotacoes candidatura={candidatura} aoMudar={atualizar} />
              </section>

              <section aria-labelledby="linha-do-tempo">
                <h2 id="linha-do-tempo" className="text-xl font-semibold">
                  Linha do tempo
                </h2>
                <LinhaDoTempo eventos={candidatura.eventos} />
              </section>

              <section aria-labelledby="anuncio">
                <h2 id="anuncio" className="text-xl font-semibold">
                  Anúncio
                </h2>
                <p className="mt-1 text-sm text-texto-suave">
                  Como estava ao autorizar. A{' '}
                  <Link to={`/vagas/${candidatura.vagaId}`} className="text-destaque underline">
                    vaga no radar
                  </Link>{' '}
                  pode ter mudado depois.
                </p>
                <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                  <dt className="text-texto-suave">Modelo</dt>
                  <dd>{candidatura.vaga.modelo ? NOME_DO_MODELO[candidatura.vaga.modelo] : 'Não informado'}</dd>
                  <dt className="text-texto-suave">Local</dt>
                  <dd>{candidatura.vaga.local ?? 'Não informado'}</dd>
                  <dt className="text-texto-suave">Salário</dt>
                  <dd>{candidatura.vaga.salario ?? 'Não informado'}</dd>
                  <dt className="text-texto-suave">Nota</dt>
                  <dd>{candidatura.vaga.nota ?? 'Sem nota'}</dd>
                </dl>
                <details className="mt-3">
                  <summary className="cursor-pointer text-destaque underline">Ver a descrição</summary>
                  <p className="mt-2 whitespace-pre-wrap wrap-anywhere">{candidatura.vaga.descricao}</p>
                </details>
              </section>
            </Cartao>
          </div>
        </>
      )}
    </>
  );
}

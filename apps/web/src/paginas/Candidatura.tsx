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
import { mensagemDoErro } from '../componentes/estilos';
import { formatarData, NOME_DO_IDIOMA, NOME_DO_MODELO } from '../componentes/rotulos';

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
      <Link to="/candidaturas" className="text-destaque underline">
        Voltar para as candidaturas
      </Link>
      <div aria-live="polite">
        {consulta.isPending && <p className="mt-4">Carregando a candidatura...</p>}
        {consulta.isError && <p className="mt-4 text-perigo">{mensagemDoErro(consulta.error)}</p>}
      </div>

      {candidatura && (
        <>
          <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-2xl font-semibold wrap-anywhere">{candidatura.cargo}</h1>
              <p className="text-texto-suave">
                {candidatura.empresa ?? 'Empresa não informada'}. Autorizada em {formatarData(candidatura.autorizadaEm)}
                {candidatura.enviadaEm && `, enviada em ${formatarData(candidatura.enviadaEm)}`}.
              </p>
            </div>
            <Etiqueta status={candidatura.status} />
          </div>
          <AcompanharEmpresa vagaId={candidatura.vagaId} empresa={candidatura.empresa} />
          {candidatura.cobrar && <AvisoDeCobranca dias={candidatura.diasSemNovidade} />}

          <Andamento candidatura={candidatura} aoMudar={atualizar} />

          <div className="mt-8 grid gap-8 lg:grid-cols-2">
            <section aria-labelledby="respostas-enviadas" className="min-w-0">
              <h2 id="respostas-enviadas" className="text-lg font-semibold">
                Respostas
              </h2>
              <RespostasEnviadas copia={candidatura.respostas} />
            </section>

            <div className="grid content-start gap-8">
              <section aria-labelledby="curriculo-usado">
                <h2 id="curriculo-usado" className="text-lg font-semibold">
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
                <h2 id="anotacoes" className="mb-2 text-lg font-semibold">
                  Anotações
                </h2>
                <Anotacoes candidatura={candidatura} aoMudar={atualizar} />
              </section>

              <section aria-labelledby="linha-do-tempo">
                <h2 id="linha-do-tempo" className="text-lg font-semibold">
                  Linha do tempo
                </h2>
                <LinhaDoTempo eventos={candidatura.eventos} />
              </section>

              <section aria-labelledby="anuncio">
                <h2 id="anuncio" className="text-lg font-semibold">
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
            </div>
          </div>
        </>
      )}
    </>
  );
}

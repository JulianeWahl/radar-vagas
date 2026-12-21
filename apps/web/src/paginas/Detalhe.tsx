import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import { Link, useParams } from 'react-router';
import { buscarVaga, desfazerPulo, pularVaga } from '../api/vagas';
import { AcoesDaVaga } from '../componentes/AcoesDaVaga';
import { AcompanharEmpresa } from '../componentes/AcompanharEmpresa';
import { DetalhesDaVaga, EmpresaEData, Nota } from '../componentes/DetalhesDaVaga';
import { mensagemDoErro } from '../componentes/estilos';
import { Respostas } from '../componentes/Respostas';

export function Detalhe() {
  const { id = '' } = useParams();
  const cliente = useQueryClient();
  const aviso = useRef<HTMLDivElement>(null);
  const consulta = useQuery({ queryKey: ['vaga', id], queryFn: () => buscarVaga(id) });
  const decisao = useMutation({
    mutationFn: (motivo: string | null) => (motivo === null ? desfazerPulo(Number(id)) : pularVaga(Number(id), motivo)),
    onSuccess: (vaga) => {
      cliente.setQueryData(['vaga', id], vaga);
      // O botão clicado some da tela, e o foco não pode sumir com ele.
      aviso.current?.focus();
      return cliente.invalidateQueries({ queryKey: ['vagas'] });
    },
  });
  const vaga = consulta.data;

  return (
    <>
      <title>{`${vaga?.titulo ?? 'Vaga'} - Radar de Vagas`}</title>
      <Link to="/" className="text-destaque underline">
        Voltar para a fila
      </Link>
      <div aria-live="polite">
        {consulta.isPending && <p className="mt-4">Carregando a vaga...</p>}
        {consulta.isError && <p className="mt-4 text-perigo">{mensagemDoErro(consulta.error)}</p>}
      </div>
      {vaga && (
        <>
          <div className="mt-3 flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h1 className="text-2xl font-semibold wrap-anywhere">{vaga.titulo}</h1>
              <EmpresaEData vaga={vaga} />
            </div>
            <Nota vaga={vaga} />
          </div>
          <div ref={aviso} tabIndex={-1} aria-live="polite" className="mt-2">
            {decisao.isError && <p className="text-perigo">{mensagemDoErro(decisao.error)}</p>}
            {decisao.isSuccess && (
              <p className="text-sucesso">{vaga.situacao === 'pulada' ? 'Vaga pulada.' : 'De volta à fila.'}</p>
            )}
          </div>
          <DetalhesDaVaga vaga={vaga} />
          <AcoesDaVaga
            vaga={vaga}
            ocupada={decisao.isPending}
            aoPular={(motivo) => decisao.mutate(motivo)}
            aoDesfazer={() => decisao.mutate(null)}
          />
          <AcompanharEmpresa vagaId={vaga.id} empresa={vaga.empresa} />
          <a href="#respostas" className="mt-4 inline-block text-destaque underline lg:hidden">
            Ir para as respostas
          </a>

          <div className="mt-6 grid gap-8 lg:grid-cols-2">
            <section aria-labelledby="descricao" className="min-w-0">
              <h2 id="descricao" className="text-lg font-semibold">
                Descrição
              </h2>
              <p className="mt-2 whitespace-pre-wrap wrap-anywhere">{vaga.descricao}</p>
            </section>
            <section aria-labelledby="respostas" className="min-w-0">
              <h2 id="respostas" tabIndex={-1} className="mb-2 text-lg font-semibold">
                Respostas
              </h2>
              {vaga.candidaturaId === null ? (
                <Respostas vagaId={vaga.id} podeAutorizar={vaga.situacao === 'nova'} />
              ) : (
                <p>
                  Você autorizou esta vaga. As respostas que você enviou estão guardadas na{' '}
                  <Link to={`/candidaturas/${vaga.candidaturaId}`} className="text-destaque underline">
                    página da candidatura
                  </Link>
                  .
                </p>
              )}
            </section>
          </div>
        </>
      )}
    </>
  );
}

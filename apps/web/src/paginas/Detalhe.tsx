import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { buscarVaga, desfazerPulo, pularVaga } from '../api/vagas';
import { AcoesDaVaga } from '../componentes/AcoesDaVaga';
import { AcompanharEmpresa } from '../componentes/AcompanharEmpresa';
import { DetalhesDaVaga, EmpresaEData, Nota } from '../componentes/DetalhesDaVaga';
import { mensagemDoErro } from '../componentes/estilos';
import { Respostas } from '../componentes/Respostas';
import { CabecalhoPagina } from '../componentes/ui/CabecalhoPagina';
import { Cartao } from '../componentes/ui/Cartao';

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
      <Link to="/" className="inline-flex items-center gap-1.5 font-medium text-destaque underline underline-offset-4">
        <ArrowLeft aria-hidden="true" className="size-4" />
        Voltar para a fila
      </Link>
      <div aria-live="polite">
        {consulta.isPending && <p className="mt-4">Carregando a vaga...</p>}
        {consulta.isError && <p className="mt-4 text-perigo">{mensagemDoErro(consulta.error)}</p>}
      </div>
      {vaga && (
        <>
          <div className="mt-4">
            <CabecalhoPagina titulo={vaga.titulo} acoes={<Nota vaga={vaga} tamanho="grande" />}>
              <EmpresaEData vaga={vaga} />
            </CabecalhoPagina>
          </div>
          <div ref={aviso} tabIndex={-1} aria-live="polite" className="-mt-4">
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

          <div className="mt-8 grid items-start gap-6 lg:grid-cols-2">
            <Cartao como="section" aria-labelledby="descricao" className="min-w-0">
              <h2 id="descricao" className="text-xl font-semibold">
                Descrição
              </h2>
              <p className="mt-3 whitespace-pre-wrap wrap-anywhere">{vaga.descricao}</p>
            </Cartao>
            <Cartao como="section" aria-labelledby="respostas" className="min-w-0">
              <h2 id="respostas" tabIndex={-1} className="mb-3 text-xl font-semibold">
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
            </Cartao>
          </div>
        </>
      )}
    </>
  );
}

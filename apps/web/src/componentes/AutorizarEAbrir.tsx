import type { VagaResumo } from '@radar/contratos';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { prepararRespostas } from '../api/respostas';
import { Autorizar } from './Autorizar';
import { mensagemDoErro } from './mensagemDoErro';
import { Aviso } from './ui/Aviso';
import { Botao } from './ui/Botao';
import { Modal } from './ui/Modal';

type Props = { vaga: Pick<VagaResumo, 'id' | 'titulo' | 'url' | 'urlCandidatura'> };

/** No Top 10: confere currículo e respostas numa janela, sem sair da lista, e autoriza abrindo o site. */
export function AutorizarEAbrir({ vaga }: Props) {
  const [aberto, setAberto] = useState(false);
  const respostas = useQuery({
    queryKey: ['respostas', vaga.id, 'da vaga'],
    queryFn: () => prepararRespostas(vaga.id, undefined),
    enabled: aberto,
  });
  const dados = respostas.data;
  const faltam = dados?.respostas.filter((r) => r.falta !== null).length ?? 0;

  return (
    <>
      <Botao variante="principal" onClick={() => setAberto(true)}>
        Autorizar e abrir<span className="sr-only"> {vaga.titulo}</span>
      </Botao>
      <Modal aberto={aberto} titulo="Autorizar e abrir" aoFechar={() => setAberto(false)}>
        <p className="font-medium wrap-anywhere">{vaga.titulo}</p>
        <div aria-live="polite">
          {respostas.isPending && <p className="mt-3">Preparando as respostas...</p>}
          {respostas.isError && (
            <Aviso tom="perigo" className="mt-3">
              {mensagemDoErro(respostas.error)}
            </Aviso>
          )}
        </div>
        {dados && (
          <>
            <p className="mt-3">
              <Link to={`/vagas/${vaga.id}#respostas`} className="font-medium text-destaque underline underline-offset-4">
                Revisar as respostas antes
              </Link>{' '}
              <span className="text-texto-suave">(em {dados.idioma === 'en' ? 'inglês' : 'português'}, o idioma da vaga)</span>
            </p>
            <Autorizar vagaId={vaga.id} idioma={dados.idioma} sugerido={dados.curriculo} faltam={faltam} link={vaga.urlCandidatura ?? vaga.url} />
          </>
        )}
      </Modal>
    </>
  );
}

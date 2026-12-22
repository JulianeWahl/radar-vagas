import { DIAS_MESMA_EMPRESA, type Candidatura } from '@radar/contratos';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ExternalLink, Mail } from 'lucide-react';
import { useRef, useState } from 'react';
import { buscarCandidaturasRecentes, mudarStatus } from '../../api/candidaturas';
import { mensagemDoErro } from '../mensagemDoErro';
import { formatarData } from '../rotulos';
import { Aviso } from '../ui/Aviso';
import { Botao, estiloDeBotao } from '../ui/Botao';
import { Modal } from '../ui/Modal';
import { emailDoAnuncio, montarEmail } from './email';

type Props = { candidatura: Candidatura; aoMudar: (nova: Candidatura) => void };

/** Enquanto está em Falta enviar: abrir o site, abrir o e-mail e confirmar o envio. */
export function Enviei({ candidatura, aoMudar }: Props) {
  const [conferindo, setConferindo] = useState(false);
  const mensagem = useRef<HTMLDivElement>(null);
  const recentes = useQuery({
    queryKey: ['candidaturas-recentes', candidatura.vagaId],
    queryFn: () => buscarCandidaturasRecentes(candidatura.vagaId),
  });
  const envio = useMutation({
    mutationFn: () => mudarStatus(candidatura.id, { status: 'enviada' }),
    onSuccess: (nova) => {
      setConferindo(false);
      aoMudar(nova);
    },
    onError: () => mensagem.current?.focus(),
  });

  // Só as outras que já foram enviadas. Autorizada e não enviada não chegou à empresa.
  const enviadas = (recentes.data?.recentes ?? []).filter((c) => c.id !== candidatura.id && c.enviadaEm !== null);
  const link = candidatura.vaga.urlCandidatura ?? candidatura.vaga.url;
  const para = emailDoAnuncio(candidatura.vaga.descricao);

  function confirmar() {
    if (envio.isPending) return;
    // Se a conferência falhou, o aviso não aparece: melhor perguntar do que registrar sem conferir.
    if (enviadas.length > 0 || recentes.isError) setConferindo(true);
    else envio.mutate();
  }

  return (
    <>
      <p className="mt-2">
        Falta enviar. Abra o site da vaga ou o e-mail, cole as respostas abaixo e envie. Depois, clique em Enviei.
      </p>
      <div className="mt-3 flex flex-wrap gap-3">
        {link && (
          <a href={link} target="_blank" rel="noopener noreferrer" className={estiloDeBotao({ variante: 'secundario' })}>
            <ExternalLink aria-hidden="true" className="size-4" />
            Abrir site da vaga<span className="sr-only"> (nova aba)</span>
          </a>
        )}
        <a
          href={montarEmail({ cargo: candidatura.cargo, descricao: candidatura.vaga.descricao, respostas: candidatura.respostas })}
          className={estiloDeBotao({ variante: 'secundario' })}
        >
          <Mail aria-hidden="true" className="size-4" />
          Abrir e-mail
        </a>
        <Botao variante="principal" aria-disabled={envio.isPending} onClick={confirmar}>
          {envio.isPending ? 'Registrando...' : 'Enviei'}
        </Botao>
      </div>
      <p className="mt-2 text-sm text-texto-suave">
        {para ? `O e-mail vai para ${para}, o endereço do anúncio.` : 'O anúncio não traz e-mail: preencha o destinatário.'} O
        assunto e o texto já vêm prontos. Anexe o currículo {candidatura.curriculo.nome} e envie você mesma.
      </p>
      <div ref={mensagem} tabIndex={-1} aria-live="polite">
        {envio.isError && (
          <Aviso tom="perigo" className="mt-3">
            {mensagemDoErro(envio.error)}
          </Aviso>
        )}
      </div>

      <Modal
        aberto={conferindo}
        titulo="Enviei"
        aoFechar={() => setConferindo(false)}
        acoes={
          <>
            <Botao variante="fantasma" onClick={() => setConferindo(false)}>
              Cancelar
            </Botao>
            <Botao variante="principal" aria-disabled={envio.isPending} onClick={() => !envio.isPending && envio.mutate()}>
              {envio.isPending ? 'Registrando...' : 'Registrar envio'}
            </Botao>
          </>
        }
      >
        {recentes.isError ? (
          <Aviso tom="alerta">
            Não deu para conferir se você já enviou candidatura para esta empresa nos últimos {DIAS_MESMA_EMPRESA} dias. Confira em
            Candidaturas antes de registrar.
          </Aviso>
        ) : (
          <Aviso tom="alerta">
            <p>Você já enviou candidatura para esta empresa nos últimos {DIAS_MESMA_EMPRESA} dias:</p>
            <ul className="mt-1 list-disc pl-5">
              {enviadas.map((c) => (
                <li key={c.id}>
                  {c.cargo}, enviada em {formatarData(c.enviadaEm ?? c.autorizadaEm)}
                </li>
              ))}
            </ul>
          </Aviso>
        )}
        <p className="mt-3">Registrar o envio de {candidatura.cargo} mesmo assim?</p>
      </Modal>
    </>
  );
}

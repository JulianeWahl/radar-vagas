import type { Vaga } from '@radar/contratos';
import { useId, useRef, useState, type SyntheticEvent } from 'react';
import { Link } from 'react-router';
import { ExternalLink } from 'lucide-react';
import { Botao, estiloDeBotao } from './ui/Botao';
import { estiloDeEntrada } from './ui/Campo';
import { JaMeCandidatei } from './JaMeCandidatei';

type Props = {
  vaga: Pick<Vaga, 'id' | 'titulo' | 'empresa' | 'url' | 'urlCandidatura' | 'situacao' | 'fonte'>;
  ocupada: boolean;
  aoPular: (motivo: string) => void;
  aoDesfazer: () => void;
};

const MOTIVOS_COMUNS = ['Exige mudança', 'Nível acima do meu', 'Tecnologia fora do meu foco', 'Salário baixo', 'Já me candidatei'];

export function AcoesDaVaga({ vaga, ocupada, aoPular, aoDesfazer }: Props) {
  const id = useId();
  const [pulando, setPulando] = useState(false);
  const botaoPular = useRef<HTMLButtonElement>(null);

  function confirmar(evento: SyntheticEvent<HTMLFormElement>) {
    evento.preventDefault();
    const motivo = new FormData(evento.currentTarget).get('motivo');
    if (!ocupada && typeof motivo === 'string' && motivo.trim()) aoPular(motivo.trim());
  }

  function cancelar() {
    setPulando(false);
    botaoPular.current?.focus();
  }

  return (
    <>
      <div className="mt-5 flex flex-wrap gap-2.5">
        {vaga.urlCandidatura && (
          <a href={vaga.urlCandidatura} target="_blank" rel="noopener noreferrer" className={estiloDeBotao({ variante: 'principal' })}>
            <ExternalLink aria-hidden="true" className="size-4" />
            Abrir site da vaga<span className="sr-only"> {vaga.titulo} (nova aba)</span>
          </a>
        )}
        <a
          href={vaga.url}
          target="_blank"
          rel="noopener noreferrer"
          className={estiloDeBotao({ variante: vaga.urlCandidatura ? 'secundario' : 'principal' })}
        >
          {!vaga.urlCandidatura && <ExternalLink aria-hidden="true" className="size-4" />}
          {vaga.urlCandidatura ? 'Ver anúncio' : 'Abrir vaga'}
          <span className="sr-only"> {vaga.titulo} (nova aba)</span>
        </a>
        {vaga.situacao === 'nova' && <JaMeCandidatei vaga={vaga} />}
        {vaga.situacao === 'nova' && (
          <Botao ref={botaoPular} variante="fantasma" aria-expanded={pulando} onClick={() => setPulando(!pulando)}>
            Pular<span className="sr-only"> {vaga.titulo}</span>
          </Botao>
        )}
        {vaga.situacao === 'pulada' && (
          <Botao aria-disabled={ocupada} onClick={() => !ocupada && aoDesfazer()}>
            Devolver à fila<span className="sr-only"> {vaga.titulo}</span>
          </Botao>
        )}
        {vaga.fonte === 'manual' && (
          <Link to={`/vagas/${vaga.id}/editar`} className={estiloDeBotao({ variante: 'fantasma' })}>
            Editar<span className="sr-only"> {vaga.titulo}</span>
          </Link>
        )}
      </div>

      {pulando && vaga.situacao === 'nova' && (
        <form onSubmit={confirmar} className="mt-4 grid max-w-md gap-3 rounded-cartao bg-superficie-suave p-4">
          <div>
            <label htmlFor={`${id}-motivo`} className="font-medium">
              Por que você vai pular?
            </label>
            <input
              id={`${id}-motivo`}
              name="motivo"
              required
              maxLength={200}
              autoFocus
              autoComplete="off"
              list={`${id}-motivos`}
              className={`mt-1 ${estiloDeEntrada()}`}
            />
            <datalist id={`${id}-motivos`}>
              {MOTIVOS_COMUNS.map((motivo) => (
                <option key={motivo} value={motivo} />
              ))}
            </datalist>
          </div>
          <div className="flex gap-2.5">
            <Botao type="submit" variante="principal" aria-disabled={ocupada}>
              Confirmar
            </Botao>
            <Botao variante="fantasma" onClick={cancelar}>
              Cancelar
            </Botao>
          </div>
        </form>
      )}
    </>
  );
}

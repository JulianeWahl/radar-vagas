import type { Vaga } from '@radar/contratos';
import { useId, useRef, useState, type SyntheticEvent } from 'react';
import { Link } from 'react-router';
import { botaoPrincipal, botaoSecundario, entrada } from './estilos';

type Props = {
  vaga: Pick<Vaga, 'id' | 'titulo' | 'url' | 'urlCandidatura' | 'situacao' | 'fonte'>;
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
      <div className="mt-4 flex flex-wrap gap-3">
        {vaga.urlCandidatura && (
          <a href={vaga.urlCandidatura} target="_blank" rel="noopener noreferrer" className={botaoSecundario}>
            Abrir site da vaga<span className="sr-only"> {vaga.titulo} (nova aba)</span>
          </a>
        )}
        <a href={vaga.url} target="_blank" rel="noopener noreferrer" className={botaoSecundario}>
          {vaga.urlCandidatura ? 'Ver anúncio' : 'Abrir vaga'}
          <span className="sr-only"> {vaga.titulo} (nova aba)</span>
        </a>
        {vaga.situacao === 'nova' && (
          <button
            ref={botaoPular}
            type="button"
            aria-expanded={pulando}
            onClick={() => setPulando(!pulando)}
            className={botaoSecundario}
          >
            Pular<span className="sr-only"> {vaga.titulo}</span>
          </button>
        )}
        {vaga.situacao === 'pulada' && (
          <button type="button" aria-disabled={ocupada} onClick={() => !ocupada && aoDesfazer()} className={botaoSecundario}>
            Devolver à fila<span className="sr-only"> {vaga.titulo}</span>
          </button>
        )}
        {vaga.fonte === 'manual' && (
          <Link to={`/vagas/${vaga.id}/editar`} className={botaoSecundario}>
            Editar<span className="sr-only"> {vaga.titulo}</span>
          </Link>
        )}
      </div>

      {pulando && vaga.situacao === 'nova' && (
        <form onSubmit={confirmar} className="mt-4 grid max-w-md gap-3">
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
              className={`mt-1 ${entrada}`}
            />
            <datalist id={`${id}-motivos`}>
              {MOTIVOS_COMUNS.map((motivo) => (
                <option key={motivo} value={motivo} />
              ))}
            </datalist>
          </div>
          <div className="flex gap-3">
            <button type="submit" aria-disabled={ocupada} className={botaoPrincipal}>
              Confirmar
            </button>
            <button type="button" onClick={cancelar} className={botaoSecundario}>
              Cancelar
            </button>
          </div>
        </form>
      )}
    </>
  );
}

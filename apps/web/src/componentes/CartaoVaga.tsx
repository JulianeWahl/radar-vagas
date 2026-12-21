import type { VagaResumo } from '@radar/contratos';
import { useId, useRef, useState, type SyntheticEvent } from 'react';
import { Link } from 'react-router';
import { botaoPrincipal, botaoSecundario, entrada } from './estilos';
import { formatarData, formatarPontos, NOME_DO_MODELO, nomeDaFonte, tempoDesde } from './rotulos';

type Props = {
  vaga: VagaResumo;
  ocupada: boolean;
  aoPular: (motivo: string) => void;
  aoDesfazer: () => void;
};

const MOTIVOS_COMUNS = ['Exige mudança', 'Nível acima do meu', 'Tecnologia fora do meu foco', 'Salário baixo', 'Já me candidatei'];

export function CartaoVaga({ vaga, ocupada, aoPular, aoDesfazer }: Props) {
  const id = useId();
  const [pulando, setPulando] = useState(false);
  const data = vaga.publicadaEm ?? vaga.criadaEm;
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
    <article aria-labelledby={`${id}-titulo`} className="rounded border border-borda bg-superficie p-4">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 id={`${id}-titulo`} className="text-lg font-semibold wrap-anywhere">
            {vaga.titulo}
          </h2>
          <p className="text-texto-suave">{vaga.empresa ?? 'Empresa não informada'}</p>
          <p className="mt-1 font-medium">
            {vaga.publicadaEm ? 'Publicada' : 'Adicionada'} {tempoDesde(data)}{' '}
            <span className="font-normal text-texto-suave">({formatarData(data)})</span>
          </p>
        </div>
        {vaga.nota !== null && (
          <p className="shrink-0 text-right text-texto-suave">
            <span className="sr-only">Nota </span>
            <strong className="text-2xl text-texto">{vaga.nota}</strong>
            <span className="text-sm"> de 100</span>
            {vaga.resumida && <span className="block text-sm font-medium text-aviso">Nota parcial</span>}
          </p>
        )}
      </div>

      <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
        <Dado nome="Modelo" valor={vaga.modelo ? NOME_DO_MODELO[vaga.modelo] : 'Não informado'} />
        <Dado nome="Local" valor={vaga.local ?? vaga.pais ?? 'Não informado'} />
        <Dado nome="Salário" valor={vaga.salario ?? 'Não informado'} />
        <Dado nome="Fonte" valor={nomeDaFonte(vaga.fonte)} />
      </dl>

      {(vaga.avisos.length > 0 || vaga.encerradaEm || vaga.repetidaDe) && (
        <ul aria-label="Avisos" className="mt-3 border-l-4 border-aviso pl-3 text-aviso">
          {vaga.encerradaEm && <li>Possivelmente encerrada: saiu da fonte em {formatarData(vaga.encerradaEm)}</li>}
          {vaga.repetidaDe && (
            <li>
              Possível repetida{vaga.repetidaDe.situacao === 'pulada' && ' de uma vaga que você pulou'}:{' '}
              <a href={vaga.repetidaDe.url} target="_blank" rel="noopener noreferrer" className="underline">
                {vaga.repetidaDe.titulo}, {nomeDaFonte(vaga.repetidaDe.fonte)}
                <span className="sr-only"> (nova aba)</span>
              </a>
            </li>
          )}
          {vaga.avisos.map((aviso) => (
            <li key={aviso}>{aviso}</li>
          ))}
        </ul>
      )}
      {vaga.descarte && <p className="mt-3">Descartada: {vaga.descarte}</p>}
      {vaga.motivoPulo && <p className="mt-3">Você pulou: {vaga.motivoPulo}</p>}

      {vaga.motivos.length > 0 && (
        <ul aria-label="Motivos da nota" className="mt-3 grid gap-1">
          {vaga.motivos.map((motivo) => (
            <li key={motivo.texto} className="flex gap-3">
              <span className={`w-8 shrink-0 text-right tabular-nums ${corDosPontos(motivo.pontos)}`}>
                {formatarPontos(motivo.pontos)}
              </span>
              <span className="min-w-0">{motivo.texto}</span>
            </li>
          ))}
        </ul>
      )}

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
    </article>
  );
}

function Dado({ nome, valor }: { nome: string; valor: string }) {
  return (
    <div className="flex gap-1.5">
      <dt className="text-texto-suave">{nome}:</dt>
      <dd>{valor}</dd>
    </div>
  );
}

function corDosPontos(pontos: number): string {
  if (pontos === 0) return 'text-texto-suave';
  return pontos > 0 ? 'text-sucesso' : 'text-perigo';
}

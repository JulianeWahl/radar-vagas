import { esquemaStatus, type ResumoCandidatura } from '@radar/contratos';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useId } from 'react';
import { Link, useSearchParams } from 'react-router';
import { listarCandidaturas } from '../api/candidaturas';
import { AvisoDeCobranca, Etiqueta } from '../componentes/candidatura/Etiqueta';
import { botaoSecundario, entrada, mensagemDoErro } from '../componentes/estilos';
import { formatarData, NOME_DO_STATUS, tempoDesde } from '../componentes/rotulos';

export function Candidaturas() {
  const id = useId();
  const [parametros, setParametros] = useSearchParams();
  const consulta = useQuery({
    queryKey: ['candidaturas', parametros.toString()],
    queryFn: () => listarCandidaturas(parametros),
    placeholderData: keepPreviousData,
  });
  const filtrando = ['status', 'cobrar', 'busca'].some((p) => parametros.has(p));

  function mudar(nome: string, valor: string) {
    const novos = new URLSearchParams(parametros);
    if (valor) novos.set(nome, valor);
    else novos.delete(nome);
    setParametros(novos, { replace: true });
  }

  const dados = consulta.data;
  const total = dados ? Object.values(dados.totais).reduce((soma, n) => soma + n, 0) : 0;

  return (
    <>
      <title>Candidaturas - Radar de Vagas</title>
      <h1 className="text-2xl font-semibold">Candidaturas</h1>

      {dados && dados.paraCobrar > 0 && !parametros.has('cobrar') && (
        <p className="mt-3 border-l-4 border-alerta pl-3">
          {dados.paraCobrar === 1
            ? '1 candidatura está há 7 dias ou mais sem novidade.'
            : `${dados.paraCobrar} candidaturas estão há 7 dias ou mais sem novidade.`}{' '}
          <button type="button" onClick={() => mudar('cobrar', '1')} className="cursor-pointer text-destaque underline">
            Ver só essas
          </button>
        </p>
      )}

      <form
        role="search"
        aria-label="Filtrar candidaturas"
        className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
        onSubmit={(evento) => {
          evento.preventDefault();
          const busca = new FormData(evento.currentTarget).get('busca');
          mudar('busca', typeof busca === 'string' ? busca.trim() : '');
        }}
      >
        <div>
          <label htmlFor={`${id}-status`} className="text-sm">
            Status
          </label>
          <select
            id={`${id}-status`}
            value={parametros.get('status') ?? ''}
            onChange={(evento) => mudar('status', evento.target.value)}
            className={`mt-1 ${entrada}`}
          >
            <option value="">Todos{dados && ` (${total})`}</option>
            {esquemaStatus.options.map((status) => (
              <option key={status} value={status}>
                {NOME_DO_STATUS[status]}
                {dados && ` (${dados.totais[status]})`}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`${id}-busca`} className="text-sm">
            Empresa ou cargo
          </label>
          <input
            id={`${id}-busca`}
            name="busca"
            type="search"
            maxLength={100}
            defaultValue={parametros.get('busca') ?? ''}
            key={parametros.get('busca') ?? ''}
            className={`mt-1 ${entrada}`}
          />
        </div>
        <button type="submit" className={botaoSecundario}>
          Buscar
        </button>
        <label className="flex items-center gap-2 sm:col-span-3">
          <input
            type="checkbox"
            checked={parametros.has('cobrar')}
            onChange={(evento) => mudar('cobrar', evento.target.checked ? '1' : '')}
          />
          Só as que precisam de cobrança
        </label>
      </form>

      <div aria-live="polite" className="mt-4">
        {consulta.isPending && <p>Carregando as candidaturas...</p>}
        {consulta.isError && <p className="text-perigo">{mensagemDoErro(consulta.error)}</p>}
        {dados && (
          <p>
            {dados.itens.length === 0 && !filtrando && 'Nenhuma candidatura ainda. Autorize uma vaga na tela de detalhe dela.'}
            {dados.itens.length === 0 && filtrando && 'Nenhuma candidatura com esses filtros.'}
            {dados.itens.length === 1 && '1 candidatura, da novidade mais recente para a mais antiga.'}
            {dados.itens.length > 1 && `${dados.itens.length} candidaturas, da novidade mais recente para a mais antiga.`}
          </p>
        )}
        {filtrando && (
          <button type="button" onClick={() => setParametros({}, { replace: true })} className="cursor-pointer text-destaque underline">
            Limpar filtros
          </button>
        )}
      </div>

      {dados && dados.itens.length > 0 && (
        <ul className="mt-4 grid gap-3">
          {dados.itens.map((candidatura) => (
            <li key={candidatura.id}>
              <Cartao candidatura={candidatura} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Cartao({ candidatura }: { candidatura: ResumoCandidatura }) {
  return (
    <article className="rounded-campo border border-borda bg-superficie p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold wrap-anywhere">
            <Link to={`/candidaturas/${candidatura.id}`} className="text-destaque underline underline-offset-4">
              {candidatura.cargo}
            </Link>
          </h2>
          <p className="text-texto-suave">{candidatura.empresa ?? 'Empresa não informada'}</p>
        </div>
        <Etiqueta status={candidatura.status} />
      </div>
      <p className="mt-2 text-sm">
        Autorizada em {formatarData(candidatura.autorizadaEm)}. Última novidade {tempoDesde(candidatura.ultimoEventoEm)}.
      </p>
      {candidatura.cobrar && <AvisoDeCobranca dias={candidatura.diasSemNovidade} />}
    </article>
  );
}

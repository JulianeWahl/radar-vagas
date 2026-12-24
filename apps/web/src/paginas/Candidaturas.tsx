import { esquemaStatus, STATUS_FINALIZADOS, type ResumoCandidatura } from '@radar/contratos';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { listarCandidaturas } from '../api/candidaturas';
import { AvisoDeCobranca, Etiqueta } from '../componentes/candidatura/Etiqueta';
import { mensagemDoErro } from '../componentes/mensagemDoErro';
import { formatarData, NOME_DO_STATUS, tempoDesde } from '../componentes/rotulos';
import { Botao } from '../componentes/ui/Botao';
import { estiloDeEntrada } from '../componentes/ui/Campo';
import { Select } from '../componentes/ui/Select';
import { ChevronDown, Send } from 'lucide-react';
import { Aviso } from '../componentes/ui/Aviso';
import { CabecalhoPagina } from '../componentes/ui/CabecalhoPagina';
import { Cartao } from '../componentes/ui/Cartao';
import { Esqueleto } from '../componentes/ui/Esqueleto';
import { EstadoVazio } from '../componentes/ui/EstadoVazio';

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
  const ativas = dados?.itens.filter((c) => !STATUS_FINALIZADOS.includes(c.status)) ?? [];
  const finalizadas = dados?.itens.filter((c) => STATUS_FINALIZADOS.includes(c.status)) ?? [];

  return (
    <>
      <title>Candidaturas - Radar de Vagas</title>
      <CabecalhoPagina titulo="Candidaturas" />

      {dados && dados.paraCobrar > 0 && !parametros.has('cobrar') && (
        <Aviso tom="alerta">
          {dados.paraCobrar === 1
            ? '1 candidatura está há 7 dias ou mais sem novidade.'
            : `${dados.paraCobrar} candidaturas estão há 7 dias ou mais sem novidade.`}{' '}
          <button type="button" onClick={() => mudar('cobrar', '1')} className="cursor-pointer font-semibold underline underline-offset-4">
            Ver só essas
          </button>
        </Aviso>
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
          <Select
            id={`${id}-status`}
            value={parametros.get('status') ?? ''}
            onChange={(evento) => mudar('status', evento.target.value)}
            className={`mt-1 ${estiloDeEntrada()}`}
          >
            <option value="">Todos{dados && ` (${total})`}</option>
            {esquemaStatus.options.map((status) => (
              <option key={status} value={status}>
                {NOME_DO_STATUS[status]}
                {dados && ` (${dados.totais[status]})`}
              </option>
            ))}
          </Select>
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
            className={`mt-1 ${estiloDeEntrada()}`}
          />
        </div>
        <Botao variante="secundario" type="submit">
          Buscar
        </Botao>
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
        {consulta.isPending && <Esqueleto rotulo="Carregando as candidaturas..." />}
        {consulta.isError && <Aviso tom="perigo">{mensagemDoErro(consulta.error)}</Aviso>}
        {dados && dados.itens.length === 0 && !filtrando && (
          <EstadoVazio icone={Send} titulo="Nenhuma candidatura ainda.">
            Autorize uma vaga na tela de detalhe dela.
          </EstadoVazio>
        )}
        {dados && (dados.itens.length > 0 || filtrando) && (
          <p>
            {dados.itens.length === 0 && filtrando && 'Nenhuma candidatura com esses filtros.'}
            {ativas.length === 1 && '1 candidatura ativa, da novidade mais recente para a mais antiga.'}
            {ativas.length > 1 && `${ativas.length} candidaturas ativas, da novidade mais recente para a mais antiga.`}
            {ativas.length === 0 && finalizadas.length > 0 && 'Nenhuma candidatura ativa.'}
          </p>
        )}
        {filtrando && (
          <Botao variante="link" onClick={() => setParametros({}, { replace: true })}>
            Limpar filtros
          </Botao>
        )}
      </div>

      {ativas.length > 0 && <ListaDeCandidaturas itens={ativas} />}
      {finalizadas.length > 0 && (
        // Filtrando por Recusada ou Encerrada, a seção já vem aberta: é o que foi pedido.
        <Finalizadas key={parametros.get('status') ?? ''} itens={finalizadas} abertaDeInicio={ativas.length === 0} />
      )}
    </>
  );
}

function ListaDeCandidaturas({ itens }: { itens: ResumoCandidatura[] }) {
  return (
    <ul className="mt-4 grid gap-4">
      {itens.map((candidatura) => (
        <li key={candidatura.id}>
          <CartaoCandidatura candidatura={candidatura} />
        </li>
      ))}
    </ul>
  );
}

/** Recusadas e encerradas: ficam guardadas, mas recolhidas, para não disputar espaço com as que estão andando. */
function Finalizadas({ itens, abertaDeInicio }: { itens: ResumoCandidatura[]; abertaDeInicio: boolean }) {
  const id = useId();
  const [aberta, setAberta] = useState(abertaDeInicio);
  return (
    <section aria-labelledby={`${id}-titulo`} className="mt-8 border-t border-borda pt-4">
      <h2 id={`${id}-titulo`} className="text-lg font-semibold">
        <Botao variante="fantasma" aria-expanded={aberta} aria-controls={`${id}-lista`} onClick={() => setAberta(!aberta)}>
          <ChevronDown aria-hidden="true" className={`size-4 transition-transform ${aberta ? 'rotate-180' : ''}`} />
          Finalizadas ({itens.length})
        </Botao>
      </h2>
      <p className="text-sm text-texto-suave">Recusadas e encerradas, da novidade mais recente para a mais antiga.</p>
      <div id={`${id}-lista`} hidden={!aberta}>
        <ListaDeCandidaturas itens={itens} />
      </div>
    </section>
  );
}

function CartaoCandidatura({ candidatura }: { candidatura: ResumoCandidatura }) {
  return (
    <Cartao como="article">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-xl font-semibold wrap-anywhere">
            <Link
              to={`/candidaturas/${candidatura.id}`}
              className="underline decoration-borda-forte decoration-1 underline-offset-4 transition-colors hover:text-destaque hover:decoration-destaque"
            >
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
    </Cartao>
  );
}

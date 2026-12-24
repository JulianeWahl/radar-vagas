import { esquemaLista, type Lista } from '@radar/contratos';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router';
import { desfazerPulo, listarVagas, pularVaga } from '../api/vagas';
import { BotaoColetar } from '../componentes/BotaoColetar';
import { mensagemDoErro } from '../componentes/mensagemDoErro';
import { Filtros } from '../componentes/Filtros';
import { enderecoDaAba, filtrosGuardados, guardarFiltros, semFiltro, semFiltros, temFiltro } from '../componentes/filtrosDaFila';
import { GrupoDeVagas } from '../componentes/GrupoDeVagas';
import { Botao } from '../componentes/ui/Botao';
import { CabecalhoPagina } from '../componentes/ui/CabecalhoPagina';
import { Inbox, SearchX } from 'lucide-react';
import { Aviso } from '../componentes/ui/Aviso';
import { Esqueleto } from '../componentes/ui/Esqueleto';
import { EstadoVazio } from '../componentes/ui/EstadoVazio';

const LISTAS: { lista: Lista; nome: string }[] = [
  { lista: 'fila', nome: 'Para decidir' },
  { lista: 'puladas', nome: 'Puladas' },
  { lista: 'descartadas', nome: 'Descartadas' },
  { lista: 'encerradas', nome: 'Encerradas' },
];
const VAZIO: Record<Lista, string> = {
  fila: 'A fila está vazia. Busque vagas novas ou adicione uma.',
  puladas: 'Você ainda não pulou nenhuma vaga.',
  descartadas: 'Nenhuma vaga foi descartada.',
  encerradas: 'Nenhuma vaga marcada como encerrada. Use o botão Vaga encerrada quando souber que uma fechou.',
};

type Decisao = { id: number; titulo: string; motivo: string | null };

export function Fila() {
  // Os filtros ficam no endereço (recarregar, voltar e trocar de aba mantêm a busca) e no navegador,
  // para o radar lembrar deles quando for aberto de novo.
  const [parametros, setParametros] = useSearchParams();
  const lista = esquemaLista.catch('fila').parse(parametros.get('lista') ?? 'fila');
  const pagina = Number(parametros.get('pagina') ?? 1);
  const filtrando = temFiltro(parametros);
  const restaurou = useRef(false);
  useEffect(() => {
    const guarda = typeof window === 'undefined' ? undefined : window.localStorage;
    if (!restaurou.current) {
      restaurou.current = true;
      const guardados = filtrosGuardados(guarda);
      // Sem filtro no endereço, volta aos da última visita; com filtro no endereço (um link), vale o endereço.
      if (!temFiltro(parametros) && temFiltro(guardados)) {
        const novos = new URLSearchParams(parametros);
        guardados.forEach((valor, nome) => novos.set(nome, valor));
        setParametros(novos, { replace: true });
        return;
      }
    }
    guardarFiltros(parametros, guarda);
  }, [parametros, setParametros]);

  const cliente = useQueryClient();
  const resumo = useRef<HTMLDivElement>(null);
  const vagas = useQuery({
    queryKey: ['vagas', parametros.toString()],
    queryFn: () => listarVagas(parametros.toString()),
    placeholderData: keepPreviousData,
  });
  const decisao = useMutation({
    mutationFn: ({ id, motivo }: Decisao) => (motivo === null ? desfazerPulo(id) : pularVaga(id, motivo)),
    onSuccess: async () => {
      await cliente.invalidateQueries({ queryKey: ['vagas'] });
      // O cartão some da lista, e o foco não pode sumir com ele.
      resumo.current?.focus();
    },
  });

  function mudar(nome: string, valor: string) {
    const novos = new URLSearchParams(parametros);
    if (valor) novos.set(nome, valor);
    else novos.delete(nome);
    if (nome !== 'pagina') novos.delete('pagina');
    setParametros(novos);
  }

  function irPara(numero: number) {
    mudar('pagina', String(numero));
    resumo.current?.focus();
  }

  const dados = vagas.data;
  const feita = decisao.isSuccess ? decisao.variables : null;

  return (
    <>
      <title>Fila - Radar de Vagas</title>
      <CabecalhoPagina titulo="Fila de vagas" acoes={<BotaoColetar />} />

      <nav aria-label="Listas" className="flex flex-wrap gap-x-6 gap-y-1 border-b border-borda">
        {LISTAS.map((opcao) => (
          <Link
            key={opcao.lista}
            to={enderecoDaAba(opcao.lista, parametros)}
            aria-current={lista === opcao.lista ? 'page' : undefined}
            className="-mb-px border-b-2 border-transparent py-2 font-medium text-texto-suave transition-colors hover:text-texto aria-[current=page]:border-destaque aria-[current=page]:text-destaque"
          >
            {opcao.nome}
            {dados && ` (${dados.totais[opcao.lista]})`}
          </Link>
        ))}
      </nav>

      {dados && (
        <Filtros
          parametros={parametros}
          opcoes={dados.opcoes}
          comNota={lista !== 'descartadas'}
          aoMudar={mudar}
          aoTirar={(nome) => setParametros(semFiltro(parametros, nome))}
          aoLimpar={() => setParametros(semFiltros(parametros))}
        />
      )}

      <div aria-live="polite" className="mt-4">
        {decisao.isError && (
          <Aviso tom="perigo" className="mb-3">
            {mensagemDoErro(decisao.error)}
          </Aviso>
        )}
        {feita && (
          <Aviso tom="sucesso" className="mb-3">
            {feita.motivo === null ? 'De volta à fila' : 'Vaga pulada'}: {feita.titulo}.{' '}
            {feita.motivo !== null && (
              <button
                type="button"
                onClick={() => decisao.mutate({ ...feita, motivo: null })}
                className="cursor-pointer font-semibold underline underline-offset-4"
              >
                Desfazer
              </button>
            )}
          </Aviso>
        )}
        {vagas.isPending && <Esqueleto rotulo="Carregando as vagas..." />}
        {vagas.isError && <Aviso tom="perigo">{mensagemDoErro(vagas.error)}</Aviso>}
        {dados && (
          <div ref={resumo} tabIndex={-1} className="text-texto-suave">
            {dados.total === 0 && (
              <EstadoVazio icone={filtrando ? SearchX : Inbox} titulo={filtrando ? 'Nenhuma vaga passa nesses filtros.' : VAZIO[lista]} />
            )}
            {dados.total > 0 && `${dados.total} ${dados.total === 1 ? 'vaga' : 'vagas'}${lista === 'descartadas' ? '.' : ', da maior nota para a menor.'}`}
            {dados.total > 0 && lista === 'fila' && ' As possivelmente encerradas ficam no fim.'}
          </div>
        )}
        {dados && dados.antigas > 0 && (
          <p>
            {dados.antigas === 1 ? 'Uma vaga mais antiga está escondida.' : `${dados.antigas} vagas mais antigas estão escondidas.`}{' '}
            <Botao variante="link" onClick={() => mudar('dias', 'todas')}>
              Mostrar todas
            </Botao>
          </p>
        )}
      </div>
      {filtrando && dados?.total === 0 && (
        <Botao variante="link" onClick={() => setParametros(semFiltros(parametros))}>
          Limpar filtros
        </Botao>
      )}

      {dados && dados.itens.length > 0 && (
        <ul className="mt-4 grid gap-5">
          {dados.itens.map((vaga) => (
            <li key={vaga.id}>
              <GrupoDeVagas
                vaga={vaga}
                filtros={parametros.toString()}
                ocupada={decisao.isPending}
                aoDecidir={({ id, titulo }, motivo) => decisao.mutate({ id, titulo, motivo })}
              />
            </li>
          ))}
        </ul>
      )}

      {dados && dados.paginas > 1 && (
        <nav aria-label="Páginas" className="mt-6 flex items-center gap-4">
          {pagina > 1 && (
            <Botao onClick={() => irPara(pagina - 1)}>Anterior</Botao>
          )}
          <span>
            Página {pagina} de {dados.paginas}
          </span>
          {pagina < dados.paginas && (
            <Botao onClick={() => irPara(pagina + 1)}>Próxima</Botao>
          )}
        </nav>
      )}
    </>
  );
}

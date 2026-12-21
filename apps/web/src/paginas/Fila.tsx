import { esquemaLista, type Lista } from '@radar/contratos';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import { Link, useSearchParams } from 'react-router';
import { desfazerPulo, listarVagas, pularVaga } from '../api/vagas';
import { BotaoColetar } from '../componentes/BotaoColetar';
import { botaoSecundario, mensagemDoErro } from '../componentes/estilos';
import { Filtros } from '../componentes/Filtros';
import { GrupoDeVagas } from '../componentes/GrupoDeVagas';

const LISTAS: { lista: Lista; nome: string }[] = [
  { lista: 'fila', nome: 'Para decidir' },
  { lista: 'puladas', nome: 'Puladas' },
  { lista: 'descartadas', nome: 'Descartadas' },
];
const VAZIO: Record<Lista, string> = {
  fila: 'A fila está vazia. Busque vagas novas ou adicione uma.',
  puladas: 'Você ainda não pulou nenhuma vaga.',
  descartadas: 'Nenhuma vaga foi descartada.',
};

type Decisao = { id: number; titulo: string; motivo: string | null };

export function Fila() {
  // Os filtros ficam no endereço: recarregar e voltar mantêm a busca.
  const [parametros, setParametros] = useSearchParams();
  const lista = esquemaLista.catch('fila').parse(parametros.get('lista') ?? 'fila');
  const pagina = Number(parametros.get('pagina') ?? 1);
  const filtrando = ['notaMin', 'dias', 'modelo', 'pais', 'fonte'].some((nome) => parametros.has(nome));

  const cliente = useQueryClient();
  const resumo = useRef<HTMLParagraphElement>(null);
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
      <div className="flex flex-wrap items-start justify-between gap-4">
        <h1 className="text-2xl font-semibold">Fila de vagas</h1>
        <BotaoColetar />
      </div>

      <nav aria-label="Listas" className="mt-4 flex flex-wrap gap-x-5 gap-y-1 border-b border-borda">
        {LISTAS.map((opcao) => (
          <Link
            key={opcao.lista}
            to={opcao.lista === 'fila' ? '/' : `/?lista=${opcao.lista}`}
            aria-current={lista === opcao.lista ? 'page' : undefined}
            className="border-b-2 border-transparent py-2 text-destaque aria-[current=page]:border-destaque aria-[current=page]:font-semibold"
          >
            {opcao.nome}
            {dados && ` (${dados.totais[opcao.lista]})`}
          </Link>
        ))}
      </nav>

      {dados && (
        <Filtros parametros={parametros} opcoes={dados.opcoes} comNota={lista !== 'descartadas'} aoMudar={mudar} />
      )}

      <div aria-live="polite" className="mt-4">
        {decisao.isError && <p className="text-perigo">{mensagemDoErro(decisao.error)}</p>}
        {feita && (
          <p className="text-sucesso">
            {feita.motivo === null ? 'De volta à fila' : 'Vaga pulada'}: {feita.titulo}.{' '}
            {feita.motivo !== null && (
              <button
                type="button"
                onClick={() => decisao.mutate({ ...feita, motivo: null })}
                className="cursor-pointer text-destaque underline"
              >
                Desfazer
              </button>
            )}
          </p>
        )}
        {vagas.isPending && <p>Carregando as vagas...</p>}
        {vagas.isError && <p className="text-perigo">{mensagemDoErro(vagas.error)}</p>}
        {dados && (
          <p ref={resumo} tabIndex={-1} className="text-texto-suave">
            {dados.total === 0 && (filtrando ? 'Nenhuma vaga passa nesses filtros.' : VAZIO[lista])}
            {dados.total > 0 && `${dados.total} ${dados.total === 1 ? 'vaga' : 'vagas'}${lista === 'descartadas' ? '.' : ', da maior nota para a menor.'}`}
            {dados.total > 0 && lista === 'fila' && ' As possivelmente encerradas ficam no fim.'}
          </p>
        )}
        {dados && dados.antigas > 0 && (
          <p>
            {dados.antigas === 1 ? 'Uma vaga mais antiga está escondida.' : `${dados.antigas} vagas mais antigas estão escondidas.`}{' '}
            <button type="button" onClick={() => mudar('dias', 'todas')} className="cursor-pointer text-destaque underline">
              Mostrar todas
            </button>
          </p>
        )}
      </div>
      {filtrando && (
        <Link to={lista === 'fila' ? '/' : `/?lista=${lista}`} className="text-destaque underline">
          Limpar filtros
        </Link>
      )}

      {dados && dados.itens.length > 0 && (
        <ul className="mt-4 grid gap-4">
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
            <button type="button" onClick={() => irPara(pagina - 1)} className={botaoSecundario}>
              Anterior
            </button>
          )}
          <span>
            Página {pagina} de {dados.paginas}
          </span>
          {pagina < dados.paginas && (
            <button type="button" onClick={() => irPara(pagina + 1)} className={botaoSecundario}>
              Próxima
            </button>
          )}
        </nav>
      )}
    </>
  );
}

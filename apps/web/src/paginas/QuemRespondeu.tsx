import type { ResultadoLocalizador } from '@radar/contratos';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useId, useRef, useState } from 'react';
import { Link } from 'react-router';
import { buscarCandidatura, localizar } from '../api/candidaturas';
import { AvisoDeCobranca, Etiqueta } from '../componentes/candidatura/Etiqueta';
import { RespostasEnviadas } from '../componentes/candidatura/RespostasEnviadas';
import { botaoPrincipal, botaoSecundario, entrada, mensagemDoErro } from '../componentes/estilos';
import { formatarData } from '../componentes/rotulos';

type Candidata = ResultadoLocalizador['candidatas'][number];

export function QuemRespondeu() {
  const id = useId();
  const resultado = useRef<HTMLDivElement>(null);
  const [escolhida, setEscolhida] = useState<number | null>(null);
  // O texto fica só na memória da página: pode ter dados de outras pessoas.
  const busca = useMutation({
    mutationFn: localizar,
    onSuccess: (dados) => {
      setEscolhida(dados.certeza === 'clara' ? (dados.candidatas[0]?.candidatura.id ?? null) : null);
      resultado.current?.focus();
    },
  });
  const dados = busca.data;

  return (
    <>
      <title>Quem me respondeu? - Radar de Vagas</title>
      <h1 className="text-2xl font-semibold">Quem me respondeu?</h1>
      <form
        className="mt-4 grid max-w-2xl gap-3"
        onSubmit={(evento) => {
          evento.preventDefault();
          const texto = new FormData(evento.currentTarget).get('texto');
          if (typeof texto === 'string' && texto.trim() && !busca.isPending) busca.mutate(texto);
        }}
      >
        <div>
          <label htmlFor={`${id}-texto`} className="font-medium">
            Cole a mensagem ou digite o nome da empresa
          </label>
          <p id={`${id}-dica`} className="text-sm text-texto-suave">
            Vale o e-mail inteiro, com o remetente. O texto não é guardado.
          </p>
          <textarea
            id={`${id}-texto`}
            name="texto"
            required
            maxLength={20_000}
            aria-describedby={`${id}-dica`}
            className={`mt-1 field-sizing-content min-h-28 ${entrada}`}
          />
        </div>
        <div>
          <button type="submit" aria-disabled={busca.isPending} className={botaoPrincipal}>
            {busca.isPending ? 'Procurando...' : 'Procurar'}
          </button>
        </div>
      </form>

      <div ref={resultado} tabIndex={-1} aria-live="polite" className="mt-6 max-w-3xl">
        {busca.isError && <p className="text-perigo">{mensagemDoErro(busca.error)}</p>}
        {dados && dados.alertas.length > 0 && (
          <div className="mb-4 rounded-campo border-2 border-perigo p-4">
            <h2 className="font-semibold text-perigo">Cuidado: pode ser golpe</h2>
            <ul className="mt-2 list-disc pl-5">
              {dados.alertas.map((alerta) => (
                <li key={alerta}>{alerta}</li>
              ))}
            </ul>
          </div>
        )}
        {dados?.certeza === 'nenhuma' && (
          <p>Não achei candidatura parecida. Pode ser uma vaga em que você se candidatou fora do radar.</p>
        )}
        {dados?.certeza === 'clara' && <p>Parece ser esta candidatura:</p>}
        {dados?.certeza === 'duvida' && (
          <p>
            {dados.candidatas.length === 1
              ? 'Achei uma candidatura parecida, mas sem certeza. Confira se é esta:'
              : `Achei ${dados.candidatas.length} candidaturas parecidas. Confira qual é:`}
          </p>
        )}
      </div>

      {dados && dados.candidatas.length > 0 && (
        <ul className="mt-3 grid max-w-3xl gap-3">
          {dados.candidatas.map((candidata) => (
            <li key={candidata.candidatura.id}>
              <Cartao
                candidata={candidata}
                aberta={escolhida === candidata.candidatura.id}
                aoEscolher={() => setEscolhida(candidata.candidatura.id)}
              />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

type PropsDoCartao = { candidata: Candidata; aberta: boolean; aoEscolher: () => void };

function Cartao({ candidata: { candidatura, motivos }, aberta, aoEscolher }: PropsDoCartao) {
  return (
    <article className="rounded-campo border border-borda bg-superficie p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold wrap-anywhere">{candidatura.cargo}</h2>
          <p className="text-texto-suave">
            {candidatura.empresa ?? 'Empresa não informada'}. Autorizada em {formatarData(candidatura.autorizadaEm)}.
          </p>
        </div>
        <Etiqueta status={candidatura.status} />
      </div>
      <p className="mt-2 text-sm font-medium">Por que apareceu:</p>
      <ul className="list-disc pl-5 text-sm">
        {motivos.map((motivo) => (
          <li key={motivo}>{motivo}</li>
        ))}
      </ul>
      {candidatura.cobrar && <AvisoDeCobranca dias={candidatura.diasSemNovidade} />}
      <div className="mt-3 flex flex-wrap gap-3">
        {!aberta && (
          <button type="button" onClick={aoEscolher} className={botaoSecundario}>
            É esta: ver o que respondi<span className="sr-only"> para {candidatura.cargo}</span>
          </button>
        )}
        <Link to={`/candidaturas/${candidatura.id}`} className={botaoSecundario}>
          Abrir a candidatura<span className="sr-only"> {candidatura.cargo}</span>
        </Link>
      </div>
      {aberta && <OQueRespondi id={candidatura.id} />}
    </article>
  );
}

function OQueRespondi({ id }: { id: number }) {
  const consulta = useQuery({ queryKey: ['candidatura', String(id)], queryFn: () => buscarCandidatura(String(id)) });
  return (
    <section aria-label="O que você respondeu" className="mt-4 border-t border-borda pt-4">
      {consulta.isPending && <p>Carregando o que você respondeu...</p>}
      {consulta.isError && <p className="text-perigo">{mensagemDoErro(consulta.error)}</p>}
      {consulta.data && (
        <>
          <p className="text-sm">
            Currículo enviado: <span className="font-medium">{consulta.data.curriculo.nome}</span>
          </p>
          <RespostasEnviadas copia={consulta.data.respostas} />
        </>
      )}
    </section>
  );
}

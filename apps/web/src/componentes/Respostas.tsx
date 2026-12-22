import { esquemaIdiomaTexto, type Curriculo, type IdiomaTexto, type Preparacao, type Resposta } from '@radar/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { linkDoCurriculo } from '../api/perfil';
import { prepararRespostas, salvarResposta } from '../api/respostas';
import { Autorizar } from './Autorizar';
import { useAvisoAoFechar } from './avisoDeSaida';
import { mensagemDoErro } from './mensagemDoErro';
import { formatarData, NOME_DO_IDIOMA } from './rotulos';
import { estiloDeEntrada } from './ui/Campo';

export function Respostas({ vagaId, podeAutorizar, link }: { vagaId: number; podeAutorizar: boolean; link: string | null }) {
  // O idioma fica no endereço só quando é diferente do idioma da vaga.
  const [parametros, setParametros] = useSearchParams();
  const escolhido = esquemaIdiomaTexto.optional().catch(undefined).parse(parametros.get('idioma') ?? undefined);
  const chave = ['respostas', vagaId, escolhido ?? 'da vaga'];
  const consulta = useQuery({ queryKey: chave, queryFn: () => prepararRespostas(vagaId, escolhido) });

  const cliente = useQueryClient();
  const aoSalvar = (nova: Resposta) =>
    cliente.setQueryData<Preparacao>(
      chave,
      (atual) => atual && { ...atual, respostas: atual.respostas.map((r) => (r.pergunta === nova.pergunta ? nova : r)) },
    );

  if (consulta.isPending) return <p role="status">Preparando as respostas...</p>;
  if (consulta.isError) {
    return (
      <div role="alert">
        <p className="text-perigo">{mensagemDoErro(consulta.error)}</p>
        <Link to="/perfil" className="text-destaque underline">
          Abrir o perfil
        </Link>
      </div>
    );
  }

  const { idioma, idiomaDaVaga, curriculo, respostas } = consulta.data;
  const faltam = respostas.filter((r) => r.falta !== null).length;

  return (
    <>
      <fieldset className="flex flex-wrap gap-x-5 gap-y-1">
        <legend className="font-medium">Idioma das respostas</legend>
        {esquemaIdiomaTexto.options.map((opcao) => (
          <label key={opcao} className="flex items-center gap-2">
            <input
              type="radio"
              name="idioma"
              checked={idioma === opcao}
              onChange={() => setParametros(opcao === idiomaDaVaga ? {} : { idioma: opcao }, { replace: true })}
            />
            {NOME_DO_IDIOMA[opcao]}
            {opcao === idiomaDaVaga && ' (idioma da vaga)'}
          </label>
        ))}
      </fieldset>

      <CurriculoSugerido curriculo={curriculo} idioma={idioma} />

      <p role="status" className={`mt-4 ${faltam > 0 ? 'text-alerta' : 'text-sucesso'}`}>
        {faltam === 0 && 'Todas as respostas estão completas.'}
        {faltam === 1 && '1 resposta precisa de você.'}
        {faltam > 1 && `${faltam} respostas precisam de você.`}
      </p>
      <p className="text-sm text-texto-suave">
        Geradas do seu <Link to="/perfil" className="text-destaque underline">perfil</Link>. O que você editar aqui vale só
        para esta vaga e é salvo quando você sai do campo.
      </p>

      <ul className="mt-4 grid gap-5">
        {respostas.map((resposta) => (
          <li key={`${idioma}-${resposta.pergunta}`}>
            <CampoResposta vagaId={vagaId} idioma={idioma} resposta={resposta} aoSalvar={aoSalvar} />
          </li>
        ))}
      </ul>

      {podeAutorizar && <Autorizar vagaId={vagaId} idioma={idioma} sugerido={curriculo} faltam={faltam} link={link} />}
    </>
  );
}

function CurriculoSugerido({ curriculo, idioma }: { curriculo: Curriculo | null; idioma: IdiomaTexto }) {
  return (
    <p className="mt-4">
      <span className="font-medium">Currículo sugerido:</span>{' '}
      {curriculo ? (
        <>
          <a href={linkDoCurriculo(curriculo.id)} className="text-destaque underline wrap-anywhere">
            {curriculo.nome}
          </a>
          , enviado em {formatarData(curriculo.enviadoEm)}
        </>
      ) : (
        <span className="text-alerta">
          você ainda não enviou um em {NOME_DO_IDIOMA[idioma].toLowerCase()}.{' '}
          <Link to="/perfil#curriculos" className="underline">
            Enviar
          </Link>
        </span>
      )}
    </p>
  );
}

type PropsDoCampo = { vagaId: number; idioma: IdiomaTexto; resposta: Resposta; aoSalvar: (nova: Resposta) => void };

function CampoResposta({ vagaId, idioma, resposta, aoSalvar }: PropsDoCampo) {
  const id = useId();
  // Null enquanto não há mudança: assim o campo acompanha o que vem da API.
  const [rascunho, setRascunho] = useState<string | null>(null);
  const envio = useMutation({
    mutationFn: (texto: string | null) => salvarResposta(vagaId, { idioma, pergunta: resposta.pergunta, texto }),
    // Autorizar espera as gravações com esta chave terminarem.
    mutationKey: ['resposta', vagaId],
    // Duas gravações do mesmo campo vão em ordem, e a última vale.
    scope: { id: `resposta-${vagaId}-${idioma}-${resposta.pergunta}` },
    onSuccess: (nova, enviado) => {
      aoSalvar(nova);
      // Se ela continuou digitando, o texto novo fica.
      setRascunho((atual) => (enviado === null || atual === enviado ? null : atual));
    },
  });
  const texto = rascunho ?? resposta.texto;
  const mudou = rascunho !== null && rascunho !== resposta.texto;
  useAvisoAoFechar(mudou);
  const comDica = resposta.pergunta === 'motivo' && !resposta.editada;
  const descricoes = [...(resposta.falta ? [`${id}-falta`] : []), ...(comDica ? [`${id}-dica`] : [])];

  return (
    <div>
      <label htmlFor={id} className="font-medium">
        {resposta.titulo}
      </label>
      {resposta.falta && (
        <p id={`${id}-falta`} className="text-sm text-alerta">
          <strong>{resposta.texto ? 'Incompleta' : 'Você precisa preencher'}:</strong> {resposta.falta}
        </p>
      )}
      {comDica && (
        <p id={`${id}-dica`} className="text-sm text-texto-suave">
          Este texto serve para qualquer vaga parecida. Acrescente o que chamou sua atenção nesta empresa.
        </p>
      )}
      <textarea
        id={id}
        value={texto}
        maxLength={5000}
        lang={idioma === 'pt' ? 'pt-BR' : 'en'}
        aria-describedby={descricoes.join(' ') || undefined}
        onChange={(evento) => setRascunho(evento.target.value)}
        onBlur={() => mudou && envio.mutate(texto)}
        className={`mt-1 field-sizing-content min-h-20 ${estiloDeEntrada()}`}
      />
      <div className="mt-1 flex flex-wrap items-center gap-x-4 text-sm">
        <span aria-live="polite">
          {envio.isPending && 'Salvando...'}
          {envio.isError && (
            <span className="text-perigo">
              Não foi salva. {mensagemDoErro(envio.error)}{' '}
              <button type="button" onClick={() => envio.mutate(texto)} className="cursor-pointer underline">
                Tentar de novo
              </button>
            </span>
          )}
          {envio.isSuccess && !mudou && (
            <span className="text-sucesso">{envio.variables === null ? 'De volta ao texto gerado.' : 'Salva.'}</span>
          )}
        </span>
        {resposta.editada && (
          <button
            type="button"
            onClick={() => envio.mutate(null)}
            className="cursor-pointer text-destaque underline"
          >
            Voltar ao texto gerado<span className="sr-only">: {resposta.titulo}</span>
          </button>
        )}
      </div>
    </div>
  );
}

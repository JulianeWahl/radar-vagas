import type { VagaResumo } from '@radar/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Sparkles } from 'lucide-react';
import { useId, useRef } from 'react';
import { Link } from 'react-router';
import { buscarTop, desfazerPulo, pularVaga } from '../api/vagas';
import { useAvisoGlobal } from '../componentes/AvisoGlobal';
import { AutorizarEAbrir } from '../componentes/AutorizarEAbrir';
import { BotaoPular } from '../componentes/BotaoPular';
import { BotaoVagaEncerrada } from '../componentes/BotaoVagaEncerrada';
import { BuscasRapidasDoTop } from '../componentes/BuscasRapidasDoTop';
import { VagasEmDestaque } from '../componentes/VagasEmDestaque';
import { DetalhesDaVaga, EmpresaEData, Nota } from '../componentes/DetalhesDaVaga';
import { FaltaEnviar } from '../componentes/FaltaEnviar';
import { JaMeCandidatei } from '../componentes/JaMeCandidatei';
import { mensagemDoErro } from '../componentes/mensagemDoErro';
import { formatarData } from '../componentes/rotulos';
import { Aviso } from '../componentes/ui/Aviso';
import { estiloDeBotao } from '../componentes/ui/Botao';
import { CabecalhoPagina } from '../componentes/ui/CabecalhoPagina';
import { Cartao } from '../componentes/ui/Cartao';
import { EstadoVazio } from '../componentes/ui/EstadoVazio';
import { Esqueleto } from '../componentes/ui/Esqueleto';

export function Top() {
  const cliente = useQueryClient();
  const mostrar = useAvisoGlobal();
  const resumo = useRef<HTMLParagraphElement>(null);
  const top = useQuery({ queryKey: ['top'], queryFn: buscarTop });

  const atualizar = () => Promise.all([['top'], ['vagas']].map((queryKey) => cliente.invalidateQueries({ queryKey })));
  const descarte = useMutation({
    mutationFn: ({ vaga, motivo }: { vaga: VagaResumo; motivo: string }) => pularVaga(vaga.id, motivo),
    onSuccess: async (_vaga, { vaga }) => {
      await atualizar();
      // O cartão some, e o foco não pode sumir com ele.
      resumo.current?.focus();
      mostrar({
        tom: 'sucesso',
        texto: `Descartada: ${vaga.titulo}. Se houver outra boa, ela entra no lugar.`,
        desfazer: async () => {
          try {
            await desfazerPulo(vaga.id);
            await atualizar();
            mostrar({ tom: 'sucesso', texto: `Desfeito: ${vaga.titulo} voltou ao Top 10.` });
          } catch (erro) {
            mostrar({ tom: 'perigo', texto: erro instanceof Error ? mensagemDoErro(erro) : 'Não foi possível desfazer.' });
          }
        },
      });
    },
  });

  const dados = top.data;
  return (
    <>
      <title>Top 10 de hoje - Radar de Vagas</title>
      <CabecalhoPagina
        titulo="Top 10 de hoje"
        descricao={
          dados
            ? `As melhores vagas de ${formatarData(`${dados.dia}T12:00:00`)}, de todas as fontes: nota a partir de ${dados.notaMinima}, uma por empresa e no máximo quatro por fonte. A lista fica igual até amanhã.`
            : 'As melhores vagas do dia, de todas as fontes.'
        }
      />
      <FaltaEnviar />
      <VagasEmDestaque className="mb-6" />
      <div aria-live="polite">
        {top.isPending && <Esqueleto rotulo="Escolhendo as vagas de hoje..." quantidade={3} />}
        {top.isError && <Aviso tom="perigo">{mensagemDoErro(top.error)}</Aviso>}
        {descarte.isError && (
          <Aviso tom="perigo" className="mb-3">
            {mensagemDoErro(descarte.error)}
          </Aviso>
        )}
        {dados && (
          <p ref={resumo} tabIndex={-1} className="text-texto-suave">
            {dados.vagas.length === 1 && 'Só uma vaga passou hoje.'}
            {dados.vagas.length > 1 && `${dados.vagas.length} vagas, da maior nota para a menor.`}
          </p>
        )}
      </div>

      {dados && dados.vagas.length === 0 && (
        <EstadoVazio
          icone={Sparkles}
          titulo={`Nenhuma vaga com nota ${dados.notaMinima} ou mais hoje.`}
          acao={
            <Link to="/fila" className={estiloDeBotao({ variante: 'principal' })}>
              Ver a fila completa
            </Link>
          }
        >
          A lista não completa com vaga de nota baixa. As outras continuam na fila.
        </EstadoVazio>
      )}

      {dados && dados.vagas.length > 0 && (
        <ol className="mt-4 grid gap-4">
          {dados.vagas.map((vaga, i) => (
            <li key={vaga.id}>
              <CartaoTop
                vaga={vaga}
                posicao={i + 1}
                ocupada={descarte.isPending}
                aoDescartar={(motivo) => descarte.mutate({ vaga, motivo })}
              />
            </li>
          ))}
        </ol>
      )}

      <BuscasRapidasDoTop />
    </>
  );
}

type PropsCartao = { vaga: VagaResumo; posicao: number; ocupada: boolean; aoDescartar: (motivo: string) => void };

function CartaoTop({ vaga, posicao, ocupada, aoDescartar }: PropsCartao) {
  const titulo = useId();
  return (
    <Cartao como="article" aria-labelledby={titulo}>
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 gap-3">
          <span aria-hidden="true" className="font-titulo text-2xl leading-tight font-semibold text-texto-suave">
            {posicao}.
          </span>
          <div className="min-w-0">
            <h2 id={titulo} className="text-lg font-semibold wrap-anywhere">
              <Link to={`/vagas/${vaga.id}`} className="text-destaque underline underline-offset-4">
                {vaga.titulo}
              </Link>
            </h2>
            <EmpresaEData vaga={vaga} />
          </div>
        </div>
        <Nota vaga={vaga} />
      </div>
      <DetalhesDaVaga vaga={vaga} />
      <div className="mt-5 flex flex-wrap gap-2.5">
        <Link to={`/vagas/${vaga.id}`} className={estiloDeBotao({ variante: 'secundario' })}>
          Ver detalhes<span className="sr-only"> de {vaga.titulo}</span>
        </Link>
        <AutorizarEAbrir vaga={vaga} />
        <JaMeCandidatei vaga={vaga} />
        <BotaoPular titulo={vaga.titulo} ocupada={ocupada} aoPular={aoDescartar} rotulo="Descartar" />
        <BotaoVagaEncerrada vaga={vaga} />
      </div>
    </Cartao>
  );
}

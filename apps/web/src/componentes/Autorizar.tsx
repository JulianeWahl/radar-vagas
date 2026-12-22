import type { Curriculo, IdiomaTexto } from '@radar/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { autorizar } from '../api/candidaturas';
import { listarCurriculos } from '../api/perfil';
import { mensagemDoErro } from './mensagemDoErro';
import { Botao } from './ui/Botao';
import { NOME_DO_IDIOMA } from './rotulos';
import { estiloDeEntrada } from './ui/Campo';
import { Select } from './ui/Select';

type Props = {
  vagaId: number;
  idioma: IdiomaTexto;
  sugerido: Curriculo | null;
  faltam: number;
  /** O site da candidatura, ou o anúncio. Abre em outra aba no mesmo clique. */
  /** Null na vaga sem link: autoriza sem abrir aba. */
  link: string | null;
};

export function Autorizar({ vagaId, idioma, sugerido, faltam, link }: Props) {
  const id = useId();
  const cliente = useQueryClient();
  const navegar = useNavigate();
  const curriculos = useQuery({ queryKey: ['curriculos'], queryFn: listarCurriculos });
  const [escolhido, setEscolhido] = useState<number | null>(null);
  const curriculoId = escolhido ?? sugerido?.id ?? curriculos.data?.curriculos[0]?.id ?? null;

  const envio = useMutation({
    mutationFn: async (curriculo: number) => {
      // O clique tira o foco do campo editado, que começa a salvar. A cópia precisa do texto salvo.
      for (let tentativa = 0; cliente.isMutating({ mutationKey: ['resposta', vagaId] }) > 0 && tentativa < 200; tentativa++) {
        await new Promise((pronto) => setTimeout(pronto, 50));
      }
      return autorizar(vagaId, { idioma, curriculoId: curriculo });
    },
    onSuccess: async (candidatura) => {
      await cliente.invalidateQueries({ queryKey: ['vagas'] });
      await cliente.invalidateQueries({ queryKey: ['vaga', String(vagaId)] });
      await cliente.invalidateQueries({ queryKey: ['candidaturas'] });
      await cliente.invalidateQueries({ queryKey: ['top'] });
      await navegar(`/candidaturas/${candidatura.id}`);
    },
  });

  const lista = curriculos.data?.curriculos ?? [];
  return (
    <section aria-labelledby={`${id}-titulo`} className="mt-8 rounded-cartao bg-superficie-suave p-4">
      <h3 id={`${id}-titulo`} className="text-lg font-semibold">
        Autorizar candidatura
      </h3>
      <p className="mt-1 text-sm text-texto-suave">
        Autorizar não envia nada. O radar guarda uma cópia da vaga e destas respostas em{' '}
        {NOME_DO_IDIOMA[idioma].toLowerCase()}, abre o site da vaga em outra aba e mostra as respostas, com um botão para
        copiar cada uma. A candidatura fica em Falta enviar até você clicar em Enviei.
      </p>

      {curriculos.isPending && <p className="mt-3">Carregando os currículos...</p>}
      {curriculos.isError && <p className="mt-3 text-perigo">{mensagemDoErro(curriculos.error)}</p>}
      {curriculos.isSuccess && lista.length === 0 && (
        <p className="mt-3 text-alerta">
          Envie um currículo antes de autorizar.{' '}
          <Link to="/perfil#curriculos" className="underline">
            Abrir o perfil
          </Link>
        </p>
      )}

      {curriculoId !== null && (
        <form
          className="mt-3 grid gap-3"
          onSubmit={(evento) => {
            evento.preventDefault();
            if (envio.isPending) return;
            // Abre dentro do clique: depois de esperar a API, o navegador bloquearia a aba nova.
            if (link) window.open(link, '_blank', 'noopener,noreferrer');
            envio.mutate(curriculoId);
          }}
        >
          <div>
            <label htmlFor={`${id}-curriculo`} className="font-medium">
              Currículo que você vai enviar
            </label>
            <Select
              id={`${id}-curriculo`}
              value={curriculoId}
              onChange={(evento) => setEscolhido(Number(evento.target.value))}
              className={`mt-1 ${estiloDeEntrada()}`}
            >
              {lista.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome} ({NOME_DO_IDIOMA[c.idioma]})
                </option>
              ))}
            </Select>
          </div>
          {faltam > 0 && (
            <p className="text-alerta">
              {faltam === 1 ? '1 resposta ainda precisa' : `${faltam} respostas ainda precisam`} de você. A cópia guarda o texto
              como está agora.
            </p>
          )}
          <div>
            <Botao type="submit" variante="principal" aria-disabled={envio.isPending}>
              {envio.isPending ? 'Autorizando...' : link ? 'Autorizar e abrir' : 'Autorizar'}
              {link && <span className="sr-only"> (o site da vaga abre em nova aba)</span>}
            </Botao>
          </div>
        </form>
      )}
      <div aria-live="polite">{envio.isError && <p className="mt-2 text-perigo">{mensagemDoErro(envio.error)}</p>}</div>
    </section>
  );
}

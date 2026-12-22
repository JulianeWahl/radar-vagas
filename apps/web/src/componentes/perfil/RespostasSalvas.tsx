import { esquemaEdicaoRespostaSalva, type RespostaSalva } from '@radar/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState, type SyntheticEvent } from 'react';
import { apagarRespostaSalva, editarRespostaSalva, listarRespostasSalvas } from '../../api/respostasSalvas';
import { mensagemDoErro } from '../mensagemDoErro';
import { formatarData } from '../rotulos';
import { Botao } from '../ui/Botao';
import { Campo } from '../ui/Campo';

/** As respostas que você escreveu no painel da extensão, para as perguntas que o radar não sabia responder. */
export function RespostasSalvas() {
  const cliente = useQueryClient();
  const titulo = useRef<HTMLHeadingElement>(null);
  const lista = useQuery({ queryKey: ['respostas-salvas'], queryFn: listarRespostasSalvas });
  const [editando, setEditando] = useState<number | null>(null);
  const atualizar = () => cliente.invalidateQueries({ queryKey: ['respostas-salvas'] });
  const edicao = useMutation({ mutationFn: editarRespostaSalva, onSuccess: atualizar });
  const remocao = useMutation({
    mutationFn: apagarRespostaSalva,
    onSuccess: async () => {
      await atualizar();
      // O botão clicado some da lista, e o foco não pode sumir com ele.
      titulo.current?.focus();
    },
  });

  function apagar(resposta: RespostaSalva) {
    if (!window.confirm(`Apagar a resposta para "${resposta.pergunta}"? A extensão deixa de preencher esta pergunta.`)) return;
    edicao.reset();
    remocao.mutate(resposta.id);
  }

  const erro = remocao.error;

  return (
    <section aria-labelledby="respostas-salvas" className="mt-10">
      <h2 id="respostas-salvas" ref={titulo} tabIndex={-1} className="text-lg font-semibold">
        Respostas salvas pela extensão
      </h2>
      <p className="text-sm text-texto-suave">
        No painel da extensão, o botão "Salvar no meu perfil" guarda aqui a sua resposta. Nas próximas vagas, a mesma pergunta é preenchida
        sozinha.
      </p>

      <div aria-live="polite" className="mt-2">
        {erro && <p className="text-perigo">{mensagemDoErro(erro)}</p>}
        {remocao.isSuccess && <p className="text-sucesso">Resposta apagada.</p>}
        {edicao.isSuccess && editando === null && <p className="text-sucesso">Resposta salva.</p>}
        {lista.isPending && <p>Carregando as respostas salvas...</p>}
        {lista.isError && <p className="text-perigo">{mensagemDoErro(lista.error)}</p>}
        {lista.data?.respostas.length === 0 && <p>Nenhuma resposta salva ainda.</p>}
      </div>

      <ul className="mt-3 grid gap-2">
        {lista.data?.respostas.map((r) => (
          <li key={r.id} className="rounded-cartao border border-borda bg-superficie px-4 py-3 shadow-cartao">
            <h3 className="font-semibold wrap-anywhere">{r.pergunta}</h3>
            {editando === r.id ? (
              <Edicao
                resposta={r}
                salvando={edicao.isPending}
                erro={edicao.error ? mensagemDoErro(edicao.error) : undefined}
                aoSalvar={(texto) => edicao.mutate({ id: r.id, texto }, { onSuccess: () => setEditando(null) })}
                aoCancelar={() => {
                  edicao.reset();
                  setEditando(null);
                }}
              />
            ) : (
              <>
                <p className="mt-1 whitespace-pre-line wrap-anywhere">{r.texto}</p>
                <p className="mt-1 text-sm text-texto-suave">Atualizada em {formatarData(r.atualizadaEm)}</p>
                <div className="mt-2 flex flex-wrap gap-4">
                  <button
                    type="button"
                    onClick={() => {
                      edicao.reset();
                      remocao.reset();
                      setEditando(r.id);
                    }}
                    className="cursor-pointer text-sm text-destaque underline"
                  >
                    Editar<span className="sr-only"> a resposta para {r.pergunta}</span>
                  </button>
                  <button
                    type="button"
                    aria-disabled={remocao.isPending}
                    onClick={() => !remocao.isPending && apagar(r)}
                    className="cursor-pointer text-sm text-perigo underline"
                  >
                    Apagar<span className="sr-only"> a resposta para {r.pergunta}</span>
                  </button>
                </div>
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

type PropsEdicao = {
  resposta: RespostaSalva;
  salvando: boolean;
  erro: string | undefined;
  aoSalvar: (texto: string) => void;
  aoCancelar: () => void;
};

function Edicao({ resposta, salvando, erro, aoSalvar, aoCancelar }: PropsEdicao) {
  const [problema, setProblema] = useState<string>();
  const nome = `resposta-salva-${resposta.id}`;

  function aoEnviar(evento: SyntheticEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (salvando) return;
    const lida = esquemaEdicaoRespostaSalva.safeParse({ texto: new FormData(evento.currentTarget).get(nome) });
    if (!lida.success) {
      setProblema(lida.error.issues[0]?.message);
      document.getElementById(nome)?.focus();
      return;
    }
    setProblema(undefined);
    aoSalvar(lida.data.texto);
  }

  return (
    <form noValidate onSubmit={aoEnviar} className="mt-2 grid gap-3">
      <Campo nome={nome} rotulo="Resposta" erro={problema ?? erro}>
        {/* O foco vai direto para o texto ao abrir a edição. */}
        {(a) => <textarea {...a} rows={4} maxLength={5000} defaultValue={resposta.texto} autoFocus />}
      </Campo>
      <div className="flex flex-wrap gap-2">
        <Botao variante="principal" type="submit" aria-disabled={salvando}>
          {salvando ? 'Salvando...' : 'Salvar'}
        </Botao>
        <Botao onClick={aoCancelar}>Cancelar</Botao>
      </div>
    </form>
  );
}

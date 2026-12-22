import {
  esquemaIdiomaTexto,
  TAMANHO_MAXIMO_CURRICULO,
  type Curriculo,
} from "@radar/contratos";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState, type SyntheticEvent } from "react";
import {
  apagarCurriculo,
  enviarCurriculo,
  linkDoCurriculo,
  listarCurriculos,
} from "../../api/perfil";
import { Campo } from "../ui/Campo";
import { mensagemDoErro } from "../mensagemDoErro";
import { DEMO } from "../../demo/modo";
import { ForaDaDemo } from "../ForaDaDemo";
import { formatarData, NOME_DO_IDIOMA } from "../rotulos";
import { Botao } from "../ui/Botao";
import { Select } from "../ui/Select";

export function Curriculos() {
  const cliente = useQueryClient();
  const titulo = useRef<HTMLHeadingElement>(null);
  const lista = useQuery({
    queryKey: ["curriculos"],
    queryFn: listarCurriculos,
  });
  const [erroDoArquivo, setErroDoArquivo] = useState<string>();
  const atualizar = () =>
    Promise.all([
      cliente.invalidateQueries({ queryKey: ["curriculos"] }),
      cliente.invalidateQueries({ queryKey: ["respostas"] }),
    ]);
  const envio = useMutation({
    mutationFn: enviarCurriculo,
    onSuccess: atualizar,
  });
  const remocao = useMutation({
    mutationFn: apagarCurriculo,
    onSuccess: async () => {
      await atualizar();
      // O botão clicado some da lista, e o foco não pode sumir com ele.
      titulo.current?.focus();
    },
  });

  function aoEnviar(evento: SyntheticEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (envio.isPending) return;
    const formulario = evento.currentTarget;
    const campos = new FormData(formulario);
    const arquivo = campos.get("arquivo");
    const problema = conferir(arquivo);
    setErroDoArquivo(problema);
    if (problema || !(arquivo instanceof File)) {
      document.getElementById("arquivo")?.focus();
      return;
    }
    remocao.reset();
    const idioma = esquemaIdiomaTexto.parse(campos.get("idiomaCurriculo"));
    envio.mutate({ arquivo, idioma }, { onSuccess: () => formulario.reset() });
  }

  function apagar(curriculo: Curriculo) {
    if (
      !window.confirm(
        `Apagar "${curriculo.nome}" do radar? O seu arquivo original continua onde está.`,
      )
    )
      return;
    envio.reset();
    remocao.mutate(curriculo.id);
  }

  const erro = envio.error ?? remocao.error;

  return (
    <section aria-labelledby="curriculos" className="mt-6">
      <h2
        id="curriculos"
        ref={titulo}
        tabIndex={-1}
        className="text-lg font-semibold"
      >
        Currículos
      </h2>
      <p className="text-sm text-texto-suave">
        O radar guarda uma cópia na sua máquina, fora do Git, e sugere o mais
        recente no idioma da resposta.
      </p>

      {DEMO ? (
        <ForaDaDemo className="mt-3">
          No radar real, o currículo em PDF ou DOCX fica guardado no computador
          de quem usa.
        </ForaDaDemo>
      ) : (
        <form
          noValidate
          onSubmit={aoEnviar}
          className="mt-3 grid items-end gap-4 sm:grid-cols-[2fr_1fr_auto]"
        >
          <Campo
            nome="arquivo"
            rotulo="Arquivo PDF ou DOCX, até 5 MB"
            erro={erroDoArquivo}
          >
            {(a) => <input {...a} type="file" accept=".pdf,.docx" required />}
          </Campo>
          <Campo nome="idiomaCurriculo" rotulo="Idioma do currículo">
            {(a) => (
              <Select {...a}>
                {esquemaIdiomaTexto.options.map((idioma) => (
                  <option key={idioma} value={idioma}>
                    {NOME_DO_IDIOMA[idioma]}
                  </option>
                ))}
              </Select>
            )}
          </Campo>
          <Botao
            variante="principal"
            type="submit"
            aria-disabled={envio.isPending}
          >
            {envio.isPending ? "Enviando..." : "Guardar cópia"}
          </Botao>
        </form>
      )}

      <div aria-live="polite" className="mt-2">
        {erro && <p className="text-perigo">{mensagemDoErro(erro)}</p>}
        {envio.isSuccess && (
          <p className="text-sucesso">Guardado: {envio.data.nome}.</p>
        )}
        {remocao.isSuccess && (
          <p className="text-sucesso">Apagado: {remocao.data.nome}.</p>
        )}
        {lista.isPending && <p>Carregando os currículos...</p>}
        {lista.isError && (
          <p className="text-perigo">{mensagemDoErro(lista.error)}</p>
        )}
        {lista.data?.curriculos.length === 0 && (
          <p>Nenhum currículo guardado ainda.</p>
        )}
      </div>

      <ul className="mt-3 grid gap-2">
        {lista.data?.curriculos.map((c) => (
          <li
            key={c.id}
            className="flex flex-wrap items-baseline gap-x-4 rounded-cartao border border-borda bg-superficie px-4 py-3 shadow-cartao"
          >
            <a
              href={linkDoCurriculo(c.id)}
              className="text-destaque underline wrap-anywhere"
            >
              {c.nome}
            </a>
            <span className="text-sm text-texto-suave">
              {NOME_DO_IDIOMA[c.idioma]}, {Math.ceil(c.tamanho / 1024)} KB,
              enviado em {formatarData(c.enviadoEm)}
            </span>
            <button
              type="button"
              aria-disabled={remocao.isPending}
              onClick={() => !remocao.isPending && apagar(c)}
              className="cursor-pointer text-sm text-perigo underline"
            >
              Apagar<span className="sr-only"> {c.nome}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

// Só para responder rápido. Quem confere o conteúdo é a API.
function conferir(arquivo: FormDataEntryValue | null): string | undefined {
  if (!(arquivo instanceof File) || arquivo.size === 0)
    return "Escolha um arquivo que não esteja vazio.";
  if (arquivo.size > TAMANHO_MAXIMO_CURRICULO)
    return "O arquivo passa de 5 MB.";
  return undefined;
}

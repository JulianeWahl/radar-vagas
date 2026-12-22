import { esquemaLinkDaVaga, type Vaga } from "@radar/contratos";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link2 } from "lucide-react";
import { useId, useRef, useState, type SyntheticEvent } from "react";
import { colarLink } from "../api/vagas";
import { mensagemDoErro } from "./mensagemDoErro";
import { Aviso } from "./ui/Aviso";
import { Botao } from "./ui/Botao";
import { Campo } from "./ui/Campo";

/** Para a vaga que entrou "Sem link": cola o link do anúncio ou da candidatura depois. */
export function ColarLink({ vaga }: { vaga: Pick<Vaga, "id" | "titulo"> }) {
  const id = useId();
  const cliente = useQueryClient();
  const campo = useRef<HTMLInputElement>(null);
  const [erroLocal, setErroLocal] = useState<string | undefined>();
  const envio = useMutation({
    mutationFn: (url: string) => colarLink(vaga.id, url),
    onSuccess: async (atualizada) => {
      cliente.setQueryData(["vaga", String(vaga.id)], atualizada);
      await Promise.all(
        [["vagas"], ["top"]].map((queryKey) =>
          cliente.invalidateQueries({ queryKey }),
        ),
      );
    },
  });

  function aoEnviar(evento: SyntheticEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (envio.isPending) return;
    const lido = esquemaLinkDaVaga.safeParse({
      url: campo.current?.value ?? "",
    });
    if (!lido.success) {
      setErroLocal(lido.error.issues[0]?.message ?? "Link inválido.");
      campo.current?.focus();
      return;
    }
    setErroLocal(undefined);
    envio.mutate(lido.data.url);
  }

  return (
    <form
      onSubmit={aoEnviar}
      noValidate
      className="mt-4 max-w-xl rounded-campo border border-borda p-4"
      aria-labelledby={`${id}-titulo`}
    >
      <h2
        id={`${id}-titulo`}
        className="flex items-center gap-2 text-base font-semibold"
      >
        <Link2 aria-hidden="true" className="size-4" />
        Esta vaga está sem link
      </h2>
      <div className="mt-3">
        <Campo
          nome={`${id}-url`}
          rotulo="Link da vaga"
          ajuda="Cole o link do anúncio ou da candidatura, começando com http:// ou https://."
          erro={erroLocal}
        >
          {(atributos) => (
            <input
              {...atributos}
              ref={campo}
              name="url"
              type="url"
              inputMode="url"
              autoComplete="off"
              onChange={() => erroLocal && setErroLocal(undefined)}
            />
          )}
        </Campo>
      </div>
      <div className="mt-3">
        <Botao
          type="submit"
          variante="secundario"
          aria-disabled={envio.isPending}
        >
          {envio.isPending ? "Salvando..." : "Salvar link"}
        </Botao>
      </div>
      <div aria-live="polite" className="mt-3 empty:hidden">
        {envio.isError && (
          <Aviso tom="perigo">{mensagemDoErro(envio.error)}</Aviso>
        )}
      </div>
    </form>
  );
}

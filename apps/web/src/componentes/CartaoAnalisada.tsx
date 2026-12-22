import {
  esquemaVagaParaSalvar,
  type VagaAnalisada,
  type VagaSalvaPelaAnalise,
} from "@radar/contratos";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Building2, ExternalLink, ListPlus, MapPin, X } from "lucide-react";
import { useId, useRef, useState } from "react";
import { Link } from "react-router";
import { salvarAnalisada } from "../api/analisar";
import { AvisosDeGolpe, MotivosDaNota, separarAvisos } from "./DetalhesDaVaga";
import { JaMeCandidatei } from "./JaMeCandidatei";
import { mensagemDoErro } from "./mensagemDoErro";
import { NOME_DO_MODELO, NOME_DO_NIVEL } from "./rotulos";
import { AnelNota } from "./ui/AnelNota";
import { Aviso } from "./ui/Aviso";
import { Badge } from "./ui/Badge";
import { Botao } from "./ui/Botao";
import { Campo } from "./ui/Campo";
import { Cartao } from "./ui/Cartao";

type Props = {
  vaga: VagaAnalisada;
  /** O id do título, para a tela devolver o foco a este cartão. */
  idDoTitulo: string;
  aoDescartar: () => void;
};

type Salva = VagaSalvaPelaAnalise & { candidatei: boolean };

export function CartaoAnalisada({ vaga, idDoTitulo, aoDescartar }: Props) {
  const id = useId();
  const cliente = useQueryClient();
  const [link, setLink] = useState(vaga.link ?? "");
  const [erroDoLink, setErroDoLink] = useState<string | undefined>();
  const [salva, setSalva] = useState<Salva | null>(null);
  const campoDoLink = useRef<HTMLInputElement>(null);
  const resultado = useRef<HTMLDivElement>(null);
  const avaliacao = vaga.avaliacao;
  const { golpe, outros } = separarAvisos(avaliacao?.avisos ?? []);

  const salvar = useMutation({
    mutationFn: async (candidatei: boolean) => ({
      ...(await salvarAnalisada({
        titulo: vaga.titulo,
        empresa: vaga.empresa,
        local: vaga.local,
        link: link.trim() || null,
        descricao: vaga.descricao,
      })),
      candidatei,
    }),
    onSuccess: async (dados) => {
      setSalva(dados);
      requestAnimationFrame(() => resultado.current?.focus());
      await Promise.all(
        [["vagas"], ["top"]].map((queryKey) =>
          cliente.invalidateQueries({ queryKey }),
        ),
      );
    },
  });

  function pedir(candidatei: boolean) {
    if (salvar.isPending) return;
    // O link é opcional: sem ele, a vaga fica "Sem link" e dá para colar depois, no detalhe.
    const lido = esquemaVagaParaSalvar.shape.link.safeParse(
      link.trim() || null,
    );
    if (!lido.success) {
      setErroDoLink(lido.error.issues[0]?.message ?? "Link inválido.");
      campoDoLink.current?.focus();
      return;
    }
    setErroDoLink(undefined);
    salvar.mutate(candidatei);
  }

  const detalhes = [
    // "Remoto · Remoto": o modelo só aparece quando o local já não diz o mesmo.
    vaga.modelo &&
      vaga.local?.toLowerCase() !== NOME_DO_MODELO[vaga.modelo].toLowerCase() &&
      NOME_DO_MODELO[vaga.modelo],
    ...vaga.niveis.map((nivel) => NOME_DO_NIVEL[nivel]),
  ].filter((parte): parte is string => Boolean(parte));

  return (
    <Cartao como="article" aria-labelledby={idDoTitulo}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 id={idDoTitulo} tabIndex={-1} className="text-lg wrap-anywhere">
            {vaga.titulo}
          </h3>
          <p className="mt-1 flex items-center gap-1.5 text-texto-suave">
            <Building2 aria-hidden="true" className="size-4 shrink-0" />
            {vaga.empresa ?? "Empresa não informada"}
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-texto-suave">
            <MapPin aria-hidden="true" className="size-4 shrink-0" />
            {vaga.local ?? "Local não informado"}
            {detalhes.length > 0 && ` · ${detalhes.join(" · ")}`}
          </p>
          {!vaga.link && (
            <p className="mt-2">
              <Badge>Sem link</Badge>
            </p>
          )}
          {vaga.link && (
            <p className="mt-1">
              <a
                href={vaga.link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-destaque underline underline-offset-4 wrap-anywhere"
              >
                {vaga.link}
                <ExternalLink
                  aria-hidden="true"
                  className="size-3.5 shrink-0"
                />
                <span className="sr-only"> (nova aba)</span>
              </a>
            </p>
          )}
        </div>
        {avaliacao?.nota != null && (
          <div className="flex flex-col items-center gap-1 text-center">
            <AnelNota nota={avaliacao.nota} />
          </div>
        )}
      </div>

      {avaliacao?.nota != null ? (
        <p className="mt-3 font-semibold">Combina {avaliacao.nota}% com você</p>
      ) : (
        <p className="mt-3 text-texto-suave">
          Sem nota: preencha o{" "}
          <Link
            to="/perfil"
            className="font-medium text-destaque underline underline-offset-4"
          >
            Perfil
          </Link>{" "}
          para ver quanto a vaga combina com você.
        </p>
      )}

      <AvisosDeGolpe avisos={golpe} />
      {outros.length > 0 && (
        <ul
          aria-label="Avisos"
          className="mt-3 grid list-disc gap-1 pl-5 text-alerta"
        >
          {outros.map((aviso) => (
            <li key={aviso}>{aviso}</li>
          ))}
        </ul>
      )}
      {avaliacao && <MotivosDaNota motivos={avaliacao.motivos} />}

      {vaga.jaNoRadar && !salva && (
        <Aviso tom="info" className="mt-4">
          <p>
            Esta vaga já está no radar:{" "}
            <Link
              to={`/vagas/${vaga.jaNoRadar.id}`}
              className="font-medium underline underline-offset-4"
            >
              {vaga.jaNoRadar.titulo}
            </Link>
            . Salvar só guarda esta análise como mais uma origem.
          </p>
        </Aviso>
      )}

      <details className="mt-4">
        <summary className="cursor-pointer font-medium text-destaque">
          Texto desta vaga
        </summary>
        <p className="mt-2 whitespace-pre-line wrap-anywhere text-texto-suave">
          {vaga.descricao}
        </p>
      </details>

      <div
        ref={resultado}
        tabIndex={-1}
        aria-live="polite"
        className="mt-4 grid gap-3 outline-none"
      >
        {salvar.isError && (
          <Aviso tom="perigo">{mensagemDoErro(salvar.error)}</Aviso>
        )}
        {salva && (
          <Aviso tom="sucesso">
            <p>
              {salva.jaExistia
                ? "Esta vaga já estava no radar. Guardei esta análise como mais uma origem."
                : 'Vaga salva no radar, com a fonte "Analisada à mão".'}{" "}
              {salva.candidatei
                ? "Escolha o currículo para registrar a candidatura."
                : !salva.jaExistia && "Ela está na fila."}{" "}
              <Link
                to={`/vagas/${salva.vagaId}`}
                className="font-medium underline underline-offset-4"
              >
                Ver a vaga
              </Link>
            </p>
          </Aviso>
        )}
      </div>

      {!salva && (
        <>
          {!vaga.link && (
            <div className="mt-4 max-w-xl">
              <Campo
                nome={`${id}-link`}
                rotulo="Link da vaga (opcional)"
                ajuda="O texto não traz um link. Se tiver, cole aqui. Se não, a vaga fica Sem link e dá para colar depois, no detalhe."
                erro={erroDoLink}
              >
                {(atributos) => (
                  <input
                    {...atributos}
                    ref={campoDoLink}
                    type="url"
                    inputMode="url"
                    value={link}
                    onChange={(e) => {
                      setLink(e.target.value);
                      if (erroDoLink) setErroDoLink(undefined);
                    }}
                  />
                )}
              </Campo>
            </div>
          )}
          <div className="mt-4 flex flex-wrap gap-3">
            <Botao
              variante="principal"
              aria-disabled={salvar.isPending}
              onClick={() => pedir(false)}
            >
              <ListPlus aria-hidden="true" className="size-4" />
              {salvar.isPending && !salvar.variables
                ? "Salvando..."
                : "Salvar na fila"}
              <span className="sr-only">: {vaga.titulo}</span>
            </Botao>
            <Botao
              variante="secundario"
              aria-disabled={salvar.isPending}
              onClick={() => pedir(true)}
            >
              {salvar.isPending && salvar.variables
                ? "Salvando..."
                : "Já me candidatei"}
              <span className="sr-only">: {vaga.titulo}</span>
            </Botao>
            <Botao variante="fantasma" onClick={aoDescartar}>
              <X aria-hidden="true" className="size-4" />
              Descartar<span className="sr-only">: {vaga.titulo}</span>
            </Botao>
          </div>
        </>
      )}

      {/* Salva por "Já me candidatei": abre a mesma confirmação da fila, com o currículo e o aviso de mesma empresa. */}
      {salva?.candidatei && (
        <div className="mt-4">
          <JaMeCandidatei
            vaga={{
              id: salva.vagaId,
              titulo: vaga.titulo,
              empresa: vaga.empresa,
            }}
            iniciarAberto
          />
        </div>
      )}
    </Cartao>
  );
}

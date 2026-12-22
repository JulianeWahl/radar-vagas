import { TAMANHO_MAXIMO_IMAGEM, type VagaAnalisada } from "@radar/contratos";
import { useMutation } from "@tanstack/react-query";
import { ImageUp, ScanSearch } from "lucide-react";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type DragEvent,
  type SyntheticEvent,
} from "react";
import { analisarTexto, lerImagem } from "../api/analisar";
import { ForaDaDemo } from "../componentes/ForaDaDemo";
import { DEMO } from "../demo/modo";
import { CartaoAnalisada } from "../componentes/CartaoAnalisada";
import { mensagemDoErro } from "../componentes/mensagemDoErro";
import { Aviso } from "../componentes/ui/Aviso";
import { Botao } from "../componentes/ui/Botao";
import { CabecalhoPagina } from "../componentes/ui/CabecalhoPagina";
import { Campo } from "../componentes/ui/Campo";
import { EstadoVazio } from "../componentes/ui/EstadoVazio";
import { Esqueleto } from "../componentes/ui/Esqueleto";

const TIPOS_DE_IMAGEM = ["image/png", "image/jpeg", "image/webp", "image/bmp"];
// Entre o texto de dois prints: a mesma linha que separa vagas numa mensagem.
const SEPARADOR = "\n\n-----\n\n";

type Item = { chave: number; vaga: VagaAnalisada };
type Situacao = {
  tom: "sucesso" | "alerta" | "perigo" | "info";
  texto: string;
} | null;

export function AnalisarVaga() {
  const id = useId();
  const [texto, setTexto] = useState("");
  const [erroDoTexto, setErroDoTexto] = useState<string | undefined>();
  const [lendo, setLendo] = useState<string | null>(null);
  const [situacao, setSituacao] = useState<Situacao>(null);
  const [itens, setItens] = useState<Item[] | null>(null);
  const [arrastando, setArrastando] = useState(false);
  const campoDeTexto = useRef<HTMLTextAreaElement>(null);
  const seletor = useRef<HTMLInputElement>(null);
  const resultados = useRef<HTMLHeadingElement>(null);
  const proximaChave = useRef(0);

  const analise = useMutation({
    mutationFn: analisarTexto,
    onSuccess: ({ vagas }) => {
      setItens(vagas.map((vaga) => ({ chave: proximaChave.current++, vaga })));
      setSituacao(null);
      // Depois de desenhar: o foco vai para o título dos resultados.
      requestAnimationFrame(() => resultados.current?.focus());
    },
  });

  async function lerImagens(arquivos: File[]) {
    if (lendo !== null) return;
    const imagens = arquivos.filter((a) => TIPOS_DE_IMAGEM.includes(a.type));
    if (imagens.length === 0) {
      setSituacao({
        tom: "perigo",
        texto: "Use uma imagem PNG, JPEG, WebP ou BMP.",
      });
      return;
    }
    if (imagens.some((a) => a.size > TAMANHO_MAXIMO_IMAGEM)) {
      setSituacao({ tom: "perigo", texto: "Cada imagem pode ter até 10 MB." });
      return;
    }
    setSituacao(null);
    const lidos: string[] = [];
    try {
      for (const [indice, imagem] of imagens.entries()) {
        setLendo(
          imagens.length > 1
            ? `Lendo o print ${indice + 1} de ${imagens.length}...`
            : "Lendo o print...",
        );
        const { texto: lido } = await lerImagem(imagem);
        if (lido) lidos.push(lido);
      }
    } catch (erro) {
      setSituacao({
        tom: "perigo",
        texto:
          erro instanceof Error
            ? mensagemDoErro(erro)
            : "Não consegui ler a imagem.",
      });
      return;
    } finally {
      setLendo(null);
    }
    if (lidos.length === 0) {
      setSituacao({
        tom: "alerta",
        texto:
          "Não achei texto no print. Tente um print mais nítido ou cole o texto.",
      });
      return;
    }
    setTexto((atual) =>
      [atual.trim(), ...lidos].filter((parte) => parte !== "").join(SEPARADOR),
    );
    setErroDoTexto(undefined);
    setSituacao({
      tom: "info",
      texto:
        "Texto lido do print e colocado no campo. Confira e corrija o que a leitura errou, depois clique em Analisar. O print não foi guardado.",
    });
    campoDeTexto.current?.focus();
  }

  // Ctrl+V com uma imagem, com o foco em qualquer lugar da tela. Texto colado segue o caminho normal.
  useEffect(() => {
    const colar = (evento: ClipboardEvent) => {
      const imagens = [...(evento.clipboardData?.files ?? [])].filter((a) =>
        a.type.startsWith("image/"),
      );
      if (imagens.length === 0) return;
      evento.preventDefault();
      if (DEMO) {
        setSituacao({
          tom: "info",
          texto:
            "Na demonstração, a leitura de prints fica desligada. Cole o texto da vaga.",
        });
        return;
      }
      void lerImagens(imagens);
    };
    document.addEventListener("paste", colar);
    return () => document.removeEventListener("paste", colar);
  });

  function soltar(evento: DragEvent<HTMLDivElement>) {
    evento.preventDefault();
    setArrastando(false);
    void lerImagens([...evento.dataTransfer.files]);
  }

  function analisar(evento: SyntheticEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (analise.isPending || lendo !== null) return;
    if (texto.trim() === "") {
      setErroDoTexto("Cole o texto de uma vaga, ou um print.");
      campoDeTexto.current?.focus();
      return;
    }
    setErroDoTexto(undefined);
    analise.mutate(texto);
  }

  function descartar(chave: number) {
    if (!itens) return;
    const posicao = itens.findIndex((item) => item.chave === chave);
    const restantes = itens.filter((item) => item.chave !== chave);
    setItens(restantes);
    setSituacao({ tom: "sucesso", texto: "Vaga descartada. Nada foi salvo." });
    // O foco vai para a vaga que ocupou o lugar, ou para o título dos resultados.
    const proxima = restantes[Math.min(posicao, restantes.length - 1)];
    requestAnimationFrame(() => {
      const alvo = proxima
        ? document.getElementById(`analisada-${proxima.chave}`)
        : resultados.current;
      alvo?.focus();
    });
  }

  return (
    <>
      <title>Analisar vaga - Radar de Vagas</title>
      <CabecalhoPagina
        titulo="Analisar vaga"
        descricao="Cole o texto ou um print de uma ou mais vagas e veja na hora quanto combinam com você. Nada é salvo até você escolher."
      />

      <form onSubmit={analisar} noValidate className="grid max-w-3xl gap-4">
        <Campo
          nome={`${id}-texto`}
          rotulo="Texto das vagas"
          ajuda={
            DEMO
              ? "Cole com Ctrl+V o texto de uma ou mais vagas."
              : "Cole com Ctrl+V. Um print colado aqui, arrastado ou escolhido abaixo é lido no seu computador e o texto aparece neste campo."
          }
          erro={erroDoTexto}
        >
          {(atributos) => (
            <textarea
              {...atributos}
              ref={campoDeTexto}
              rows={12}
              value={texto}
              onChange={(e) => {
                setTexto(e.target.value);
                if (erroDoTexto) setErroDoTexto(undefined);
              }}
            />
          )}
        </Campo>

        {DEMO ? (
          <ForaDaDemo>
            No radar real, um print colado, arrastado ou escolhido vira texto
            com o Tesseract, no próprio computador.
          </ForaDaDemo>
        ) : (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setArrastando(true);
            }}
            onDragLeave={() => setArrastando(false)}
            onDrop={soltar}
            className={`flex flex-wrap items-center gap-3 rounded-campo border-2 border-dashed px-4 py-4 ${arrastando ? "border-destaque bg-destaque-suave" : "border-borda-forte"}`}
          >
            <ImageUp aria-hidden="true" className="size-6 text-destaque" />
            <p className="grow">Arraste um ou mais prints para cá, ou</p>
            <Botao
              variante="secundario"
              aria-disabled={lendo !== null}
              onClick={() => {
                if (lendo === null) seletor.current?.click();
              }}
            >
              Escolher imagem
            </Botao>
            <input
              ref={seletor}
              type="file"
              accept={TIPOS_DE_IMAGEM.join(",")}
              multiple
              hidden
              onChange={(e) => {
                void lerImagens([...(e.target.files ?? [])]);
                e.target.value = "";
              }}
            />
          </div>
        )}

        <div aria-live="polite" className="grid gap-3">
          {lendo && (
            <Aviso tom="info">{lendo} Isso leva alguns segundos.</Aviso>
          )}
          {situacao && <Aviso tom={situacao.tom}>{situacao.texto}</Aviso>}
          {analise.isError && (
            <Aviso tom="perigo">{mensagemDoErro(analise.error)}</Aviso>
          )}
        </div>

        <div>
          <Botao
            type="submit"
            variante="principal"
            aria-disabled={analise.isPending || lendo !== null}
          >
            <ScanSearch aria-hidden="true" className="size-4" />
            {analise.isPending ? "Analisando..." : "Analisar"}
          </Botao>
        </div>
      </form>

      <section aria-labelledby={`${id}-resultados`} className="mt-10 max-w-3xl">
        <h2
          id={`${id}-resultados`}
          ref={resultados}
          tabIndex={-1}
          className={
            itens === null && !analise.isPending ? "sr-only" : "text-xl"
          }
        >
          {itens === null
            ? "Resultado"
            : itens.length === 1
              ? "1 vaga encontrada"
              : `${itens.length} vagas encontradas`}
        </h2>
        {analise.isPending && (
          <Esqueleto
            rotulo="Analisando as vagas..."
            forma="cartoes"
            quantidade={1}
          />
        )}
        {itens?.length === 0 && !analise.isPending && (
          <div className="mt-4">
            <EstadoVazio icone={ScanSearch} titulo="Nenhuma vaga por aqui">
              Não achei um cargo de tecnologia no texto. Confira se ele traz o
              título da vaga, como "Desenvolvedora Front-end Júnior".
            </EstadoVazio>
          </div>
        )}
        {itens && itens.length > 0 && !analise.isPending && (
          <ul className="mt-4 grid gap-5">
            {itens.map((item) => (
              <li key={item.chave}>
                <CartaoAnalisada
                  idDoTitulo={`analisada-${item.chave}`}
                  vaga={item.vaga}
                  aoDescartar={() => descartar(item.chave)}
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

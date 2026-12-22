import type { Coleta } from "@radar/contratos";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { coletar, ultimasColetas } from "../api/vagas";
import { RefreshCw } from "lucide-react";
import { DEMO } from "../demo/modo";
import { ForaDaDemo } from "./ForaDaDemo";
import { mensagemDoErro } from "./mensagemDoErro";
import { Botao } from "./ui/Botao";
import { formatarData, nomeDaFonte } from "./rotulos";

export function BotaoColetar() {
  if (DEMO) {
    return (
      <ForaDaDemo className="max-w-md">
        No radar real, &quot;Buscar vagas novas&quot; coleta vagas de
        repositórios públicos do GitHub.
      </ForaDaDemo>
    );
  }
  return <Coletar />;
}

function Coletar() {
  const cliente = useQueryClient();
  const ultimas = useQuery({ queryKey: ["coletas"], queryFn: ultimasColetas });
  const coleta = useMutation({
    mutationFn: coletar,
    onSuccess: () =>
      Promise.all([
        cliente.invalidateQueries({ queryKey: ["vagas"] }),
        cliente.invalidateQueries({ queryKey: ["coletas"] }),
      ]),
  });
  // Uma falha ou um aviso continua na tela depois de recarregar, até a próxima coleta.
  const mostradas =
    coleta.data?.coletas ??
    ultimas.data?.coletas.filter(
      (c) => c.resultado === "falha" || c.aviso !== null,
    ) ??
    [];

  return (
    <div>
      <Botao
        variante="principal"
        aria-disabled={coleta.isPending}
        onClick={() => !coleta.isPending && coleta.mutate()}
      >
        <RefreshCw
          aria-hidden="true"
          className={`size-4 ${coleta.isPending ? "animate-spin" : ""}`}
        />
        {coleta.isPending ? "Buscando..." : "Buscar vagas novas"}
      </Botao>
      <div aria-live="polite" className="mt-2 max-w-md text-sm">
        {coleta.isError && (
          <p className="text-perigo">{mensagemDoErro(coleta.error)}</p>
        )}
        {ultimas.isError && (
          <p className="text-perigo">{mensagemDoErro(ultimas.error)}</p>
        )}
        {mostradas.map((c) => (
          <p
            key={c.fonte}
            className={
              c.resultado === "falha"
                ? "text-perigo"
                : c.aviso
                  ? "text-alerta"
                  : "text-texto-suave"
            }
          >
            {descrever(c)}
          </p>
        ))}
      </div>
    </div>
  );
}

function descrever(coleta: Coleta): string {
  const { fonte, terminadaEm, resultado, erro, aviso } = coleta;
  const nome = nomeDaFonte(fonte);
  if (resultado === "falha") {
    return `${nome} falhou em ${formatarData(terminadaEm)}. ${erro ?? "Erro desconhecido."} As vagas desta fonte podem estar desatualizadas.`;
  }
  return aviso ? `${resumir(nome, coleta)} ${aviso}` : resumir(nome, coleta);
}

function resumir(nome: string, { novas, atualizadas }: Coleta): string {
  if (novas + atualizadas === 0) return `${nome}: nada novo.`;
  return `${nome}: ${novas} ${novas === 1 ? "nova" : "novas"}, ${atualizadas} ${atualizadas === 1 ? "atualizada" : "atualizadas"}.`;
}

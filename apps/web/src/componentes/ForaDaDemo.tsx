import { MonitorOff } from "lucide-react";
import type { ReactNode } from "react";
import { LINK_DO_GITHUB } from "../demo/modo";

/** No lugar de uma parte que só funciona no computador de quem usa: diz o que ela faz e por que está desligada. */
export function ForaDaDemo({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`flex gap-2.5 rounded-campo border border-borda bg-superficie-suave px-3.5 py-2.5 text-sm ${className}`}
    >
      <MonitorOff
        aria-hidden="true"
        className="mt-0.5 size-4 shrink-0 text-texto-suave"
      />
      <p>
        <span className="font-semibold">Desligado na demonstração.</span>{" "}
        {children}
      </p>
    </div>
  );
}

/** A faixa fixa no topo de todas as telas da demonstração. */
export function FaixaDaDemo() {
  return (
    <div className="sticky top-0 z-20 bg-destaque px-4 py-2 text-center text-sm font-medium text-destaque-texto">
      Demonstração com dados fictícios. O Radar de Vagas real roda localmente.{" "}
      <a
        href={LINK_DO_GITHUB}
        target="_blank"
        rel="noopener noreferrer"
        className="underline underline-offset-4"
      >
        Ver o código no GitHub<span className="sr-only"> (nova aba)</span>
      </a>
    </div>
  );
}

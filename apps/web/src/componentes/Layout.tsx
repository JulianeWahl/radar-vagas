import { Radar } from "lucide-react";
import { NavLink, Link, Outlet } from "react-router";
import { DEMO } from "../demo/modo";
import { ProvedorDeAvisos } from "./AvisoGlobal";
import { FaixaDaDemo } from "./ForaDaDemo";

const PAGINAS = [
  { para: "/", nome: "Top 10" },
  { para: "/fila", nome: "Fila" },
  { para: "/analisar", nome: "Analisar vaga" },
  { para: "/adicionar", nome: "Adicionar vaga" },
  { para: "/candidaturas", nome: "Candidaturas" },
  { para: "/quem-respondeu", nome: "Quem me respondeu?" },
  { para: "/empresas", nome: "Empresas" },
  { para: "/perfil", nome: "Perfil" },
  { para: "/sistema", nome: "Sistema" },
];

export function Layout() {
  return (
    <ProvedorDeAvisos>
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:absolute focus:bg-superficie focus:p-3 focus:text-destaque"
      >
        Pular para o conteúdo
      </a>
      {DEMO && <FaixaDaDemo />}
      <header className="border-b border-borda bg-superficie">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Link
            to="/"
            className="flex items-center gap-2 font-titulo text-xl font-semibold"
          >
            <Radar aria-hidden="true" className="size-5 text-destaque" />
            Radar de Vagas
          </Link>
          <nav
            aria-label="Principal"
            className="flex flex-wrap gap-x-1 gap-y-1"
          >
            {PAGINAS.map(({ para, nome }) => (
              <NavLink
                key={para}
                to={para}
                end
                className="rounded-pilula px-3 py-1 font-medium text-texto-suave transition-colors hover:bg-superficie-suave hover:text-texto aria-[current=page]:bg-destaque-suave aria-[current=page]:text-destaque"
              >
                {nome}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>
      <main id="conteudo" tabIndex={-1} className="mx-auto max-w-5xl px-4 py-8">
        <Outlet />
      </main>
      {/* Fora do menu: é vitrine do portfólio, não uma tela de uso diário. */}
      <footer className="border-t border-borda">
        <div className="mx-auto flex max-w-5xl flex-wrap gap-x-4 gap-y-1 px-4 py-5 text-sm text-texto-suave">
          <span>
            {DEMO
              ? "Demonstração com dados fictícios da Juliane Demo."
              : "Radar de Vagas roda só no seu computador."}
          </span>
          <NavLink
            to="/design-system"
            className="font-medium text-destaque underline underline-offset-4"
          >
            Design System
          </NavLink>
        </div>
      </footer>
    </ProvedorDeAvisos>
  );
}

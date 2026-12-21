import { NavLink, Link, Outlet } from 'react-router';

const PAGINAS = [
  { para: '/', nome: 'Fila' },
  { para: '/adicionar', nome: 'Adicionar vaga' },
  { para: '/candidaturas', nome: 'Candidaturas' },
  { para: '/quem-respondeu', nome: 'Quem me respondeu?' },
  { para: '/empresas', nome: 'Empresas' },
  { para: '/perfil', nome: 'Perfil' },
  { para: '/sistema', nome: 'Sistema' },
];

export function Layout() {
  return (
    <>
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:absolute focus:bg-superficie focus:p-3 focus:text-destaque"
      >
        Pular para o conteúdo
      </a>
      <header className="border-b border-borda bg-superficie">
        <div className="mx-auto flex max-w-5xl flex-wrap items-baseline gap-x-6 gap-y-1 px-4 py-3">
          <Link to="/" className="text-lg font-semibold">
            Radar de Vagas
          </Link>
          <nav aria-label="Principal" className="flex flex-wrap gap-x-5">
            {PAGINAS.map(({ para, nome }) => (
              <NavLink
                key={para}
                to={para}
                end
                className="text-destaque underline-offset-4 hover:underline aria-[current=page]:underline"
              >
                {nome}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>
      <main id="conteudo" tabIndex={-1} className="mx-auto max-w-5xl px-4 py-6">
        <Outlet />
      </main>
    </>
  );
}

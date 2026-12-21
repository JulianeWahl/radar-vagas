import { Link, Outlet } from 'react-router';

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
        <div className="mx-auto max-w-5xl px-4 py-3">
          <Link to="/" className="text-lg font-semibold">
            Radar de Vagas
          </Link>
        </div>
      </header>
      <main id="conteudo" tabIndex={-1} className="mx-auto max-w-5xl px-4 py-6">
        <Outlet />
      </main>
    </>
  );
}

import { Link } from 'react-router';

export function NaoEncontrada() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Página não encontrada</h1>
      <Link to="/" className="mt-4 inline-block text-destaque underline">
        Voltar ao início
      </Link>
    </>
  );
}

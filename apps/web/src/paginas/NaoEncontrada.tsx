import { Link } from 'react-router';
import { SearchX } from 'lucide-react';
import { estiloDeBotao } from '../componentes/ui/Botao';
import { CabecalhoPagina } from '../componentes/ui/CabecalhoPagina';
import { EstadoVazio } from '../componentes/ui/EstadoVazio';

export function NaoEncontrada() {
  return (
    <>
      <CabecalhoPagina titulo="Página não encontrada" />
      <EstadoVazio icone={SearchX} titulo="Este endereço não existe no radar." acao={<Link to="/" className={estiloDeBotao({ variante: 'principal' })}>Voltar ao início</Link>} />
    </>
  );
}

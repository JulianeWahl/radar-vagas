import { useEffect } from 'react';
import { useRouteError } from 'react-router';
import { Botao } from '../componentes/ui/Botao';
import { CabecalhoPagina } from '../componentes/ui/CabecalhoPagina';

/** Aparece no lugar da tela quando ela não abre, por exemplo se o arquivo da tela não baixou. O menu continua. */
export function ErroNaTela() {
  const erro = useRouteError();
  useEffect(() => console.error(erro), [erro]);
  const naoBaixou = erro instanceof TypeError && /dynamically imported module|Importing a module script failed/i.test(erro.message);

  return (
    <div role="alert">
      <CabecalhoPagina titulo="Não consegui abrir esta tela" />
      <p>
        {naoBaixou
          ? 'O arquivo da tela não chegou. Confira se o npm run dev está rodando e tente de novo.'
          : 'Algo deu errado ao montar a tela. O detalhe está no console do navegador.'}
      </p>
      <Botao variante="secundario" className="mt-4" onClick={() => window.location.reload()}>
        Recarregar a página
      </Botao>
    </div>
  );
}

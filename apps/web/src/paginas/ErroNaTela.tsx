import { useEffect } from 'react';
import { useRouteError } from 'react-router';
import { botaoSecundario } from '../componentes/estilos';

/** Aparece no lugar da tela quando ela não abre, por exemplo se o arquivo da tela não baixou. O menu continua. */
export function ErroNaTela() {
  const erro = useRouteError();
  useEffect(() => console.error(erro), [erro]);
  const naoBaixou = erro instanceof TypeError && /dynamically imported module|Importing a module script failed/i.test(erro.message);

  return (
    <div role="alert">
      <h1 className="text-2xl font-semibold">Não consegui abrir esta tela</h1>
      <p className="mt-2">
        {naoBaixou
          ? 'O arquivo da tela não chegou. Confira se o npm run dev está rodando e tente de novo.'
          : 'Algo deu errado ao montar a tela. O detalhe está no console do navegador.'}
      </p>
      <button type="button" className={`${botaoSecundario} mt-4`} onClick={() => window.location.reload()}>
        Recarregar a página
      </button>
    </div>
  );
}

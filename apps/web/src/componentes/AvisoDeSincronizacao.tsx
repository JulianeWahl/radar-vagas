import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { buscarSincronizacao } from '../api/sincronizacao';
import { CHAVE_SINCRONIZACAO } from './CartaoSincronizacao';
import { Aviso } from './ui/Aviso';

/** No topo de todas as telas: mudanças suas sem exportar há mais de 1 dia. Os erros ficam com o cartão da tela Sistema. */
export function AvisoDeSincronizacao() {
  const estado = useQuery({ queryKey: CHAVE_SINCRONIZACAO, queryFn: buscarSincronizacao, refetchInterval: 10 * 60 * 1000 });
  if (!estado.data?.avisar) return null;
  return (
    <div className="mx-auto max-w-5xl px-4 pt-4">
      <Aviso tom="alerta">
        Você tem mudanças não exportadas.{' '}
        <Link to="/sistema#sincronizacao" className="font-semibold underline underline-offset-4">
          Exportar agora
        </Link>
      </Aviso>
    </div>
  );
}

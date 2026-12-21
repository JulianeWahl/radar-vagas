import { chaveDaEmpresa } from '@radar/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';
import { acompanharEmpresa, listarEmpresas } from '../api/empresas';
import { botaoSecundario, mensagemDoErro } from './estilos';

type Props = { vagaId: number; empresa: string | null };

/** Põe a empresa da vaga em empresas.json. Se ela já estiver lá, mostra "Já acompanha" no lugar do botão. */
export function AcompanharEmpresa({ vagaId, empresa }: Props) {
  const cliente = useQueryClient();
  const lista = useQuery({ queryKey: ['empresas'], queryFn: listarEmpresas });
  const acompanhar = useMutation({
    mutationFn: () => acompanharEmpresa(vagaId),
    onSuccess: () => cliente.invalidateQueries({ queryKey: ['empresas'] }),
  });

  if (!empresa) return null;
  const chave = chaveDaEmpresa(empresa);
  const jaAcompanha = acompanhar.isSuccess || lista.data?.some((e) => chaveDaEmpresa(e.empresa) === chave);

  return (
    <div className="mt-3" aria-live="polite">
      {jaAcompanha ? (
        <p>
          <span aria-hidden="true">✓ </span>Já acompanha a {empresa}.{' '}
          <Link to="/empresas" className="text-destaque underline">
            Ver empresas
          </Link>
        </p>
      ) : (
        <button
          type="button"
          className={botaoSecundario}
          aria-disabled={acompanhar.isPending || lista.isPending}
          onClick={() => {
            if (!acompanhar.isPending && !lista.isPending) acompanhar.mutate();
          }}
        >
          {acompanhar.isPending ? 'Guardando...' : 'Acompanhar esta empresa'}
        </button>
      )}
      {acompanhar.isError && <p className="mt-1 text-perigo">{mensagemDoErro(acompanhar.error)}</p>}
      {lista.isError && <p className="mt-1 text-sm text-texto-suave">Não consegui ler a lista de empresas: {mensagemDoErro(lista.error)}</p>}
    </div>
  );
}

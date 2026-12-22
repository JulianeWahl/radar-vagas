import { chaveDaEmpresa } from '@radar/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';
import { acompanharEmpresa, listarEmpresas } from '../api/empresas';
import { Check, Eye } from 'lucide-react';
import { mensagemDoErro } from './mensagemDoErro';
import { Botao } from './ui/Botao';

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
        <p className="flex flex-wrap items-center gap-x-1.5">
          <Check aria-hidden="true" className="size-4 text-sucesso" />
          Já acompanha a {empresa}.{' '}
          <Link to="/empresas" className="text-destaque underline">
            Ver empresas
          </Link>
        </p>
      ) : (
        <Botao
          variante="fantasma"
          aria-disabled={acompanhar.isPending || lista.isPending}
          onClick={() => {
            if (!acompanhar.isPending && !lista.isPending) acompanhar.mutate();
          }}
        >
          <Eye aria-hidden="true" className="size-4" />
          {acompanhar.isPending ? 'Guardando...' : 'Acompanhar esta empresa'}
        </Botao>
      )}
      {acompanhar.isError && <p className="mt-1 text-perigo">{mensagemDoErro(acompanhar.error)}</p>}
      {lista.isError && <p className="mt-1 text-sm text-texto-suave">Não consegui ler a lista de empresas: {mensagemDoErro(lista.error)}</p>}
    </div>
  );
}

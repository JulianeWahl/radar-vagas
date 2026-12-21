import { useQuery } from '@tanstack/react-query';
import { buscarSaude } from '../api/saude';

export function Sistema() {
  const saude = useQuery({ queryKey: ['saude'], queryFn: buscarSaude });

  return (
    <>
      <title>Estado do sistema - Radar de Vagas</title>
      <h1 className="text-2xl font-semibold">Estado do sistema</h1>
      <div aria-live="polite" className="mt-4 rounded-campo border border-borda bg-superficie p-4">
        {saude.isPending && <p>Verificando a API e o banco...</p>}
        {saude.isError && (
          <p className="text-perigo">
            A API não respondeu como esperado. Confira o terminal do <code>npm run dev</code>.
          </p>
        )}
        {saude.isSuccess && (
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
            <dt className="text-texto-suave">API</dt>
            <dd className="text-sucesso">Funcionando</dd>
            <dt className="text-texto-suave">Banco</dt>
            <dd className={saude.data.banco === 'ok' ? 'text-sucesso' : 'text-perigo'}>
              {saude.data.banco === 'ok' ? 'Conectado' : 'Fora do ar. Confira se o Docker está aberto.'}
            </dd>
          </dl>
        )}
      </div>
      <button
        type="button"
        onClick={() => void saude.refetch()}
        className="mt-4 cursor-pointer rounded-campo border border-destaque px-4 py-2 text-destaque"
      >
        Verificar de novo
      </button>
    </>
  );
}

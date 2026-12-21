import type { Coleta } from '@radar/contratos';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { coletar } from '../api/vagas';
import { botaoPrincipal, mensagemDoErro } from './estilos';
import { nomeDaFonte } from './rotulos';

export function BotaoColetar() {
  const cliente = useQueryClient();
  const coleta = useMutation({
    mutationFn: coletar,
    onSuccess: () => cliente.invalidateQueries({ queryKey: ['vagas'] }),
  });

  return (
    <div>
      <button
        type="button"
        aria-disabled={coleta.isPending}
        onClick={() => !coleta.isPending && coleta.mutate()}
        className={botaoPrincipal}
      >
        {coleta.isPending ? 'Buscando...' : 'Buscar vagas novas'}
      </button>
      <div aria-live="polite" className="mt-2 text-sm">
        {coleta.isError && <p className="text-perigo">{mensagemDoErro(coleta.error)}</p>}
        {coleta.data?.coletas.map((c) => (
          <p key={c.fonte} className={c.resultado === 'falha' ? 'text-perigo' : 'text-texto-suave'}>
            {nomeDaFonte(c.fonte)}: {descrever(c)}
          </p>
        ))}
      </div>
    </div>
  );
}

function descrever({ resultado, erro, novas, atualizadas }: Coleta): string {
  if (resultado === 'falha') return erro ?? 'falhou.';
  if (novas + atualizadas === 0) return 'nada novo.';
  return `${novas} ${novas === 1 ? 'nova' : 'novas'}, ${atualizadas} ${atualizadas === 1 ? 'atualizada' : 'atualizadas'}.`;
}

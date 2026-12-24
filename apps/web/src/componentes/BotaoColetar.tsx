import { useMutation, useQuery } from '@tanstack/react-query';
import { coletar, ultimasColetas } from '../api/vagas';
import { RefreshCw } from 'lucide-react';
import { DEMO } from '../demo/modo';
import { useAvisoGlobal } from './AvisoGlobal';
import { ForaDaDemo } from './ForaDaDemo';
import { mensagemDoErro } from './mensagemDoErro';
import { CHAVE_DA_BUSCA, useResultadoDaColeta } from './ResultadoDaColeta';
import { Botao } from './ui/Botao';

export function BotaoColetar() {
  if (DEMO) {
    return (
      <ForaDaDemo className="max-w-md">
        No radar real, &quot;Buscar vagas novas&quot; coleta vagas de repositórios públicos do GitHub.
      </ForaDaDemo>
    );
  }
  return <Coletar />;
}

function Coletar() {
  const avisar = useAvisoGlobal();
  const { mostrarColeta, verDetalhes } = useResultadoDaColeta();
  const ultimas = useQuery({ queryKey: ['coletas'], queryFn: ultimasColetas });
  const coleta = useMutation({
    mutationKey: CHAVE_DA_BUSCA,
    mutationFn: coletar,
    // O resultado vira um aviso curto no canto, com "Ver detalhes"; a tela não cresce com uma linha por fonte.
    onSuccess: ({ coletas }) => mostrarColeta(coletas),
    onError: (erro) => avisar({ tom: 'perigo', texto: mensagemDoErro(erro) }),
  });
  // Uma falha ou um aviso da última busca continua lembrado numa linha, até a próxima busca.
  const comProblema = ultimas.data?.coletas.filter((c) => c.resultado === 'falha' || c.aviso !== null) ?? [];

  return (
    <div>
      <Botao variante="principal" aria-disabled={coleta.isPending} onClick={() => !coleta.isPending && coleta.mutate()}>
        <RefreshCw aria-hidden="true" className={`size-4 ${coleta.isPending ? 'animate-spin' : ''}`} />
        {coleta.isPending ? 'Buscando...' : 'Buscar vagas novas'}
      </Botao>
      {!coleta.isPending && comProblema.length > 0 && ultimas.data && (
        <p className="mt-2 max-w-md text-sm text-alerta">
          {comProblema.length === 1
            ? '1 fonte com problema na última busca.'
            : `${comProblema.length} fontes com problema na última busca.`}{' '}
          <Botao variante="link" onClick={() => ultimas.data && verDetalhes(ultimas.data.coletas)}>
            Ver detalhes
          </Botao>
        </p>
      )}
      {ultimas.isError && <p className="mt-2 max-w-md text-sm text-perigo">{mensagemDoErro(ultimas.error)}</p>}
    </div>
  );
}

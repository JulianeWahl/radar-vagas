import { useEffect } from 'react';
import { useBlocker } from 'react-router';

/** Pergunta antes de fechar ou recarregar a aba com texto que ainda não foi salvo. */
export function useAvisoAoFechar(temMudanca: boolean): void {
  useEffect(() => {
    if (!temMudanca) return;
    const avisar = (evento: BeforeUnloadEvent) => evento.preventDefault();
    window.addEventListener('beforeunload', avisar);
    return () => window.removeEventListener('beforeunload', avisar);
  }, [temMudanca]);
}

/** Pergunta também antes de trocar de tela dentro do site. */
export function useAvisoAoSair(temMudanca: boolean): void {
  useAvisoAoFechar(temMudanca);
  const bloqueio = useBlocker(temMudanca);
  useEffect(() => {
    if (bloqueio.state !== 'blocked') return;
    if (window.confirm('Você tem mudanças que não foram salvas. Quer sair mesmo assim?')) bloqueio.proceed();
    else bloqueio.reset();
  }, [bloqueio]);
}

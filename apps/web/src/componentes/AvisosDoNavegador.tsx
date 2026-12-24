import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useNavigate } from 'react-router';
import { listarEmpresas } from '../api/empresas';
import { DEMO } from '../demo/modo';
import { CHAVE_DAS_AVISADAS, novasParaAvisar, textoDoAviso, vagasEmDestaque } from './vagasParaAvisar';

/** Os avisos do navegador existem aqui? (Não existem em alguns navegadores de celular nem fora de HTTPS/localhost.) */
export const temAvisos = (): boolean => typeof window !== 'undefined' && 'Notification' in window;

/** Pede permissão só se ainda não foi pedida. Precisa ser chamada num clique. */
export async function pedirPermissaoDeAvisos(): Promise<NotificationPermission | null> {
  if (!temAvisos()) return null;
  if (Notification.permission !== 'default') return Notification.permission;
  return Notification.requestPermission();
}

/**
 * Fica no Layout. Quando a lista de empresas é buscada de novo (depois de uma coleta, ao voltar para a aba),
 * avisa pelo navegador as vagas novas de tecnologia das empresas com "Me avisar". Nunca manda e-mail nem mensagem.
 */
export function AvisosDoNavegador() {
  const navegar = useNavigate();
  const empresas = useQuery({ queryKey: ['empresas'], queryFn: listarEmpresas, enabled: !DEMO });

  useEffect(() => {
    if (!empresas.data) return;
    let guardado: string | null;
    try {
      guardado = window.localStorage.getItem(CHAVE_DAS_AVISADAS);
    } catch {
      return; // Sem armazenamento, não dá para saber o que já foi avisado: melhor não avisar de novo a cada vez.
    }
    const { novas, guardar } = novasParaAvisar(vagasEmDestaque(empresas.data), guardado);
    try {
      window.localStorage.setItem(CHAVE_DAS_AVISADAS, guardar);
    } catch {
      return;
    }
    if (novas.length === 0 || !temAvisos() || Notification.permission !== 'granted') return;
    const { titulo, corpo } = textoDoAviso(novas);
    const aviso = new Notification(titulo, { body: corpo, tag: 'radar-vagas-empresas' });
    aviso.onclick = () => {
      window.focus();
      const [primeira] = novas;
      void navegar(novas.length === 1 && primeira ? `/vagas/${primeira.vaga.id}` : '/empresas');
      aviso.close();
    };
  }, [empresas.data, navegar]);

  return null;
}

import { esquemaDesconexaoGmail, esquemaResumoAlertas, esquemaSituacaoGmail, type DesconexaoGmail, type ResumoAlertas, type SituacaoGmail } from '@radar/contratos';
import { chamar } from './cliente';

export const buscarSituacaoGmail = (): Promise<SituacaoGmail> => chamar('GET', '/api/gmail', esquemaSituacaoGmail);

export const desconectarGmail = (): Promise<DesconexaoGmail> => chamar('DELETE', '/api/gmail', esquemaDesconexaoGmail);

/** Navegação, não chamada: o navegador vai até o login do Google e volta para a tela Sistema. */
export const ENDERECO_CONECTAR_GMAIL = '/api/gmail/conectar';

export const buscarResumoAlertas = (): Promise<ResumoAlertas> => chamar('GET', '/api/alertas', esquemaResumoAlertas);

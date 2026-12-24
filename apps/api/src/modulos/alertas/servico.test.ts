import { describe, expect, it, vi } from 'vitest';
import { emailFicticio, TEXTO_INDEED } from '../../fontes/alertas/exemplos';
import type { AlertaLido } from '../../fontes/alertas';
import { ErroApi } from '../../infra/erros';
import type { RepositorioAlertas } from './repositorio';
import { criarLeitorDeAlertas } from './servico';

const INDEED = emailFicticio({ de: 'Indeed <alerta@jobalert.indeed.com>', assunto: 'Vagas', texto: TEXTO_INDEED });
const DESCONHECIDO = emailFicticio({ de: 'Indeed <alerta@jobalert.indeed.com>', assunto: 'Novo formato', texto: 'Sem blocos de vaga.' });

function montar(opcoes: { conectado?: boolean; ids?: string[]; lidos?: string[]; token?: () => Promise<string>; falharEm?: string } = {}) {
  const gravados: { id: string; alerta: AlertaLido }[] = [];
  const repositorio: RepositorioAlertas = {
    idsJaLidos: () => Promise.resolve(new Set(opcoes.lidos ?? [])),
    gravar: (id, alerta) => {
      gravados.push({ id, alerta });
      return Promise.resolve({ novas: alerta.vagas?.length ?? 0, atualizadas: 0, semMudanca: 0 });
    },
    regravar: () => Promise.reject(new Error('não usado')),
    lidosDaFonte: () => Promise.resolve([]),
    ultimaLeitura: () => Promise.resolve(null),
    quantosLidos: () => Promise.resolve(0),
    naoReconhecidos: () => Promise.resolve([]),
  };
  const lerMensagemBruta = vi.fn((_token: string, id: string) => {
    if (id === opcoes.falharEm) return Promise.reject(new Error('sem rede'));
    return Promise.resolve(id.startsWith('x') ? DESCONHECIDO : INDEED);
  });
  const leitor = criarLeitorDeAlertas(
    {
      situacao: () => Promise.resolve({ credencial: true, contaConfigurada: true, conectado: opcoes.conectado ?? true, conta: null }),
      tokenDeAcesso: opcoes.token ?? (() => Promise.resolve('acesso')),
    },
    { listarMensagens: () => Promise.resolve(opcoes.ids ?? ['3', '2', '1']), lerMensagemBruta },
    repositorio,
  );
  return { leitor, gravados, lerMensagemBruta };
}

describe('leitor de alertas', () => {
  it('com o Gmail desconectado, não lê nada', async () => {
    const { leitor, lerMensagemBruta } = montar({ conectado: false });
    await expect(leitor.ler()).resolves.toBeNull();
    expect(lerMensagemBruta).not.toHaveBeenCalled();
  });

  it('lê só os e-mails novos, do mais antigo para o mais novo', async () => {
    const { leitor, gravados } = montar({ ids: ['3', '2', '1'], lidos: ['2'] });
    const coleta = await leitor.ler();
    expect(gravados.map(({ id }) => id)).toEqual(['1', '3']);
    expect(coleta).toMatchObject({ fonte: 'email', resultado: 'sucesso', novas: 6, recebidas: 6, aviso: null });
  });

  it('avisa quando um alerta vem num formato desconhecido, e grava esse e-mail como lido', async () => {
    const { leitor, gravados } = montar({ ids: ['x1', '1'] });
    const coleta = await leitor.ler();
    expect(coleta?.aviso).toMatch(/1 alerta\(s\) num formato que o radar não reconhece/);
    expect(gravados.find(({ id }) => id === 'x1')?.alerta.vagas).toBeNull();
  });

  it('sem autorização, registra a falha com a mensagem para reconectar', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const recusa = new ErroApi(409, 'GMAIL_RECONECTAR', 'Conecte o Gmail de novo na tela Sistema.');
    const coleta = await montar({ token: () => Promise.reject(recusa) }).leitor.ler();
    expect(coleta).toMatchObject({ resultado: 'falha', erro: 'Conecte o Gmail de novo na tela Sistema.' });
  });

  it('uma falha no meio guarda o que já foi lido, e a mensagem não expõe detalhes', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { leitor, gravados } = montar({ ids: ['3', '2', '1'], falharEm: '2' });
    const coleta = await leitor.ler();
    expect(gravados.map(({ id }) => id)).toEqual(['1']);
    expect(coleta).toMatchObject({ resultado: 'falha', erro: 'Erro inesperado. Veja o terminal da API.', novas: 3 });
  });
});

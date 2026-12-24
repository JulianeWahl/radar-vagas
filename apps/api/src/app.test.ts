import { request, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { esquemaErro, esquemaSaude, ID_DA_EXTENSAO, TAMANHO_MAXIMO_CURRICULO } from '@radar/contratos';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { criarApp, type Dependencias } from './app';
import { ErroApi } from './infra/erros';

const naoUsar = () => Promise.reject(new Error('não deveria ser chamado'));
const vagasFalsas: Dependencias['vagas'] = {
  adicionar: naoUsar,
  listar: naoUsar,
  detalhar: naoUsar,
  editar: naoUsar,
  colarLink: naoUsar,
  pular: naoUsar,
  desfazerPulo: naoUsar,
};
const curriculosFalsos: Dependencias['curriculos'] = {
  listar: naoUsar,
  maisRecente: naoUsar,
  buscar: naoUsar,
  enviar: naoUsar,
  baixar: naoUsar,
  apagar: naoUsar,
};
const candidaturasFalsas: Dependencias['candidaturas'] = {
  autorizar: naoUsar,
  listar: naoUsar,
  detalhar: naoUsar,
  mudarStatus: naoUsar,
  cobrar: naoUsar,
  anotar: naoUsar,
  localizar: naoUsar,
  registrarDireta: naoUsar,
  desfazerDireta: naoUsar,
  recentesNaEmpresa: naoUsar,
  registrarEnvioPelaExtensao: naoUsar,
  encerrarVaga: naoUsar,
  desfazerEncerramento: naoUsar,
};

let servidor: Server | undefined;

afterEach(async () => {
  vi.restoreAllMocks();
  await new Promise((pronto) => (servidor ? servidor.close(pronto) : pronto(undefined)));
  servidor = undefined;
});

// node:http em vez de fetch: o fetch não deixa trocar o cabeçalho Host.
async function chamar(
  caminho: string,
  cabecalhos: Record<string, string> = {},
  dependencias: Partial<Dependencias> = {},
  corpo?: string | Buffer,
  metodo?: string,
): Promise<{ status: number | undefined; corpo: unknown; destino: string | undefined }> {
  const aberto = criarApp({
    verificarBanco: () => Promise.resolve(),
    vagas: vagasFalsas,
    coletas: { coletar: () => Promise.resolve([]), ultimas: () => Promise.resolve([]) },
    perfil: { ler: naoUsar, salvar: naoUsar },
    respostas: { preparar: naoUsar, salvar: naoUsar },
    curriculos: curriculosFalsos,
    empresas: { listar: () => Promise.resolve([]), acompanhar: naoUsar, avisar: naoUsar },
    candidaturas: candidaturasFalsas,
    gmail: { situacao: naoUsar, iniciar: naoUsar, concluir: naoUsar, desconectar: naoUsar, tokenDeAcesso: naoUsar },
    alertas: { resumo: naoUsar },
    top: { hoje: naoUsar },
    extensao: { buscar: naoUsar },
    respostasSalvas: { listar: naoUsar, salvar: naoUsar, editar: naoUsar, apagar: naoUsar },
    telegram: { situacao: naoUsar, atualizarGrupos: naoUsar, escolher: naoUsar, desconectar: naoUsar, reler: naoUsar },
    discord: { situacao: naoUsar, reler: naoUsar },
    analise: { analisar: naoUsar, lerImagem: naoUsar, salvar: naoUsar },
    sincronizacao: { estado: naoUsar, exportar: naoUsar, importar: naoUsar },
    ...dependencias,
  }).listen(0, '127.0.0.1');
  servidor = aberto;
  await new Promise((pronto) => aberto.once('listening', pronto));
  const { port } = aberto.address() as AddressInfo;
  return new Promise((resolver, rejeitar) => {
    const method = metodo ?? (corpo === undefined ? 'GET' : 'POST');
    request({ host: '127.0.0.1', port, path: caminho, method, headers: cabecalhos, agent: false }, (res) => {
      let texto = '';
      res.setEncoding('utf8');
      res.on('data', (parte: string) => (texto += parte));
      // Redirecionamento responde texto, não JSON.
      const destino = res.headers.location;
      res.on('end', () => resolver({ status: res.statusCode, corpo: destino ? texto : (JSON.parse(texto) as unknown), destino }));
    })
      .on('error', rejeitar)
      .end(corpo);
  });
}

describe('GET /saude', () => {
  it('responde 200 quando o banco responde', async () => {
    const { status, corpo } = await chamar('/saude');
    expect(status).toBe(200);
    expect(esquemaSaude.parse(corpo)).toEqual({ api: 'ok', banco: 'ok' });
  });

  it('responde 503 e registra o erro quando o banco está fora', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { status, corpo } = await chamar('/saude', {}, {
      verificarBanco: () => Promise.reject(new Error('sem conexão')),
    });
    expect(status).toBe(503);
    expect(esquemaSaude.parse(corpo).banco).toBe('fora');
    expect(log).toHaveBeenCalledOnce();
  });
});

describe('proteção de origem', () => {
  it('recusa Host que não é local (DNS rebinding)', async () => {
    const { status, corpo } = await chamar('/saude', { host: 'malicioso.example:3333' });
    expect(status).toBe(403);
    expect(esquemaErro.parse(corpo).erro.codigo).toBe('HOST_NAO_PERMITIDO');
  });

  it.each([
    'https://malicioso.example',
    'http://localhost:5173.malicioso.example',
    'null',
    'chrome-extension://abcdefghijklmnopabcdefghijklmnop',
  ])(
    'recusa a origem %s',
    async (origin) => {
      const { status, corpo } = await chamar('/saude', { origin });
      expect(status).toBe(403);
      expect(esquemaErro.parse(corpo).erro.codigo).toBe('ORIGEM_NAO_PERMITIDA');
    },
  );

  it('aceita o próprio site', async () => {
    expect((await chamar('/saude', { origin: 'http://localhost:5173' })).status).toBe(200);
  });

  it('aceita a extensão do radar, e só ela', async () => {
    expect((await chamar('/saude', { origin: `chrome-extension://${ID_DA_EXTENSAO}` })).status).toBe(200);
  });
});

describe('respostas salvas', () => {
  const json = { 'content-type': 'application/json' };

  it('valida a resposta antes de salvar', async () => {
    const { status, corpo } = await chamar('/api/respostas-salvas', json, {}, JSON.stringify({ pergunta: 'Pode viajar?', texto: '  ' }));
    expect(status).toBe(400);
    expect(esquemaErro.parse(corpo).erro.campos?.texto).toEqual(['Escreva a resposta.']);
  });

  it('resposta que sumiu dá 404 no formato único', async () => {
    const respostasSalvas = { listar: naoUsar, salvar: naoUsar, editar: () => Promise.resolve(null), apagar: () => Promise.resolve(false) };
    const { status, corpo } = await chamar('/api/respostas-salvas/9', json, { respostasSalvas }, JSON.stringify({ texto: 'Sim.' }), 'PATCH');
    expect(status).toBe(404);
    expect(esquemaErro.parse(corpo).erro.codigo).toBe('RESPOSTA_NAO_ENCONTRADA');
  });
});

it('usa o formato único de erro em rota inexistente', async () => {
  const { status, corpo } = await chamar('/nada');
  expect(status).toBe(404);
  expect(esquemaErro.parse(corpo).erro.codigo).toBe('ROTA_NAO_ENCONTRADA');
});

describe('corpo das requisições', () => {
  const json = { 'content-type': 'application/json' };

  it('recusa formulário, que outro site conseguiria enviar', async () => {
    const tipo = { 'content-type': 'application/x-www-form-urlencoded' };
    const { status, corpo } = await chamar('/api/vagas', tipo, {}, 'url=https://exemplo.com');
    expect(status).toBe(415);
    expect(esquemaErro.parse(corpo).erro.codigo).toBe('TIPO_NAO_ACEITO');
  });

  it('explica JSON quebrado sem virar erro 500', async () => {
    const { status, corpo } = await chamar('/api/vagas', json, {}, '{');
    expect(status).toBe(400);
    expect(esquemaErro.parse(corpo).erro.codigo).toBe('JSON_INVALIDO');
  });

  it('recusa corpo grande demais', async () => {
    const { status } = await chamar('/api/vagas', json, {}, JSON.stringify({ descricao: 'a'.repeat(400_000) }));
    expect(status).toBe(413);
  });

  it('aponta cada campo inválido de uma vaga', async () => {
    const vaga = JSON.stringify({ url: 'javascript:alert(1)', titulo: ' ', descricao: 'ok' });
    const { status, corpo } = await chamar('/api/vagas', json, {}, vaga);
    expect(status).toBe(400);
    expect(Object.keys(esquemaErro.parse(corpo).erro.campos ?? {})).toEqual(['url', 'titulo']);
  });

  it('repassa o 409 de vaga repetida', async () => {
    const vagas = { ...vagasFalsas, adicionar: () => Promise.reject(new ErroApi(409, 'VAGA_REPETIDA', 'Já existe.')) };
    const vaga = JSON.stringify({ url: 'https://exemplo.com/1', titulo: 'Dev', descricao: 'ok' });
    expect((await chamar('/api/vagas', json, { vagas }, vaga)).status).toBe(409);
  });
});

describe('parâmetros das vagas', () => {
  it.each(['?notaMin=abc', '?notaMin=101', '?pagina=0', '?lista=outra', '?fonte=a&fonte=b', '/abc', '/99999999999'])(
    'recusa /api/vagas%s',
    async (resto) => expect((await chamar(`/api/vagas${resto}`)).status).toBe(400),
  );
});

describe('envio de currículo', () => {
  const arquivo = { 'content-type': 'application/octet-stream' };
  const codigo = async (caminho: string, tipo: Record<string, string>, corpo: string | Buffer) => {
    const resposta = await chamar(`/api/curriculos${caminho}`, tipo, {}, corpo);
    return [resposta.status, esquemaErro.parse(resposta.corpo).erro.codigo];
  };

  it('recusa tipos que um formulário de outro site consegue enviar', async () => {
    expect(await codigo('?nome=a.pdf&idioma=pt', { 'content-type': 'text/plain' }, '%PDF-1')).toEqual([415, 'TIPO_NAO_ACEITO']);
  });

  it('recusa arquivo vazio, idioma desconhecido e mais de 5 MB', async () => {
    expect((await codigo('?nome=a.pdf&idioma=pt', arquivo, ''))[0]).toBeGreaterThanOrEqual(400);
    expect(await codigo('?nome=a.pdf&idioma=fr', arquivo, '%PDF-1')).toEqual([400, 'DADOS_INVALIDOS']);
    const grande = Buffer.alloc(TAMANHO_MAXIMO_CURRICULO + 1);
    expect(await codigo('?nome=a.pdf&idioma=pt', arquivo, grande)).toEqual([413, 'CORPO_GRANDE_DEMAIS']);
  });

  it('entrega o conteúdo do arquivo sem alterar', async () => {
    const enviar = vi.fn(() => Promise.reject(new ErroApi(409, 'CURRICULO_REPETIDO', 'Já existe.')));
    const curriculos = { ...curriculosFalsos, enviar };
    await chamar('/api/curriculos?nome=a.pdf&idioma=pt', arquivo, { curriculos }, '%PDF-1');
    expect(enviar).toHaveBeenCalledWith({ nome: 'a.pdf', idioma: 'pt' }, Buffer.from('%PDF-1'));
  });
});

describe('acompanhar empresa', () => {
  const json = { 'content-type': 'application/json' };
  const empresa = { cidade: 'Joinville', empresa: 'Acme Fictícia', ondePublica: 'Gupy' };

  it.each([
    [true, 201],
    [false, 200],
  ])('nova=%s responde %s', async (nova, status) => {
    const empresas = { listar: () => Promise.resolve([]), acompanhar: () => Promise.resolve({ empresa, nova }), avisar: naoUsar };
    expect((await chamar('/api/empresas/acompanhar', json, { empresas }, JSON.stringify({ vagaId: 7 }))).status).toBe(status);
  });

  it.each(['{}', '{"vagaId":"7"}', '{"vagaId":7,"empresa":"x"}'])('recusa o corpo %s', async (corpo) => {
    expect((await chamar('/api/empresas/acompanhar', json, {}, corpo)).status).toBe(400);
  });

  it('Me avisar: grava a escolha e recusa corpo errado', async () => {
    const avisar = vi.fn((nome: string, ligado: boolean) => Promise.resolve({ empresa: nome, meAvisar: ligado }));
    const empresas = { listar: () => Promise.resolve([]), acompanhar: naoUsar, avisar };
    const resposta = await chamar('/api/empresas/avisar', json, { empresas }, JSON.stringify({ empresa: 'Papelaria Fictícia', ligado: true }), 'PUT');
    expect(resposta).toMatchObject({ status: 200, corpo: { empresa: 'Papelaria Fictícia', meAvisar: true } });
    expect(avisar).toHaveBeenCalledWith('Papelaria Fictícia', true);
    expect((await chamar('/api/empresas/avisar', json, { empresas }, '{"empresa":"x","ligado":"sim"}', 'PUT')).status).toBe(400);
  });
});

describe('conexão com o Gmail', () => {
  const gmail = (servico: Partial<Dependencias['gmail']>): Partial<Dependencias> => ({
    gmail: { situacao: naoUsar, iniciar: naoUsar, concluir: naoUsar, desconectar: naoUsar, tokenDeAcesso: naoUsar, ...servico },
  });

  it('manda o navegador para o login do Google', async () => {
    const url = 'https://accounts.google.com/o/oauth2/v2/auth?state=x';
    const { status, destino } = await chamar('/api/gmail/conectar', {}, gmail({ iniciar: () => Promise.resolve({ url }) }));
    expect(status).toBe(302);
    expect(destino).toBe(url);
  });

  it('sem configuração, volta para a tela Sistema com o motivo', async () => {
    const { destino } = await chamar('/api/gmail/conectar', {}, gmail({ iniciar: () => Promise.resolve({ falha: 'sem_conta' }) }));
    expect(destino).toBe('/sistema?gmail=sem_conta');
  });

  it('repassa só code, state e error ao serviço e volta com o resultado', async () => {
    const concluir = vi.fn(() => Promise.resolve('conectado' as const));
    const { destino } = await chamar('/api/gmail/retorno?code=c1&state=s1&scope=x&extra=y', {}, gmail({ concluir }));
    expect(concluir).toHaveBeenCalledWith({ code: 'c1', state: 's1' });
    expect(destino).toBe('/sistema?gmail=conectado');
  });

  it('se o Google não responder, registra o erro e volta com falha', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { destino } = await chamar('/api/gmail/retorno?code=c1&state=s1', {}, gmail({ concluir: () => Promise.reject(new Error('sem rede')) }));
    expect(destino).toBe('/sistema?gmail=falha');
    expect(log).toHaveBeenCalledOnce();
  });

  it('recusa retorno repetindo o mesmo campo', async () => {
    const concluir = vi.fn();
    const { destino } = await chamar('/api/gmail/retorno?code=a&code=b&state=s1', {}, gmail({ concluir }));
    expect(destino).toBe('/sistema?gmail=pedido_invalido');
    expect(concluir).not.toHaveBeenCalled();
  });
});

describe('analisar vaga', () => {
  const json = { 'content-type': 'application/json' };
  const binario = { 'content-type': 'application/octet-stream' };

  it('a imagem só entra como binário, não como formulário nem JSON', async () => {
    const lerImagem = vi.fn(() => Promise.resolve({ texto: 'Vaga' }));
    const analise = { analisar: naoUsar, lerImagem, salvar: naoUsar };
    expect((await chamar('/api/analisar/imagem', { 'content-type': 'multipart/form-data; boundary=x' }, { analise }, 'x')).status).toBe(415);
    expect((await chamar('/api/analisar/imagem', json, { analise }, '{}')).status).toBe(415);
    expect((await chamar('/api/analisar/imagem', binario, { analise }, Buffer.alloc(0))).corpo).toMatchObject({ erro: { codigo: 'IMAGEM_VAZIA' } });
    expect((await chamar('/api/analisar/imagem', binario, { analise }, Buffer.from('png'))).corpo).toEqual({ texto: 'Vaga' });
    expect(lerImagem).toHaveBeenCalledOnce();
  });

  it('recusa imagem maior que 10 MB', async () => {
    expect((await chamar('/api/analisar/imagem', binario, {}, Buffer.alloc(10 * 1024 * 1024 + 1))).status).toBe(413);
  });

  it('valida o texto e só aceita link http ou https ao salvar', async () => {
    expect((await chamar('/api/analisar', json, {}, JSON.stringify({ texto: '   ' }))).corpo).toMatchObject({ erro: { codigo: 'DADOS_INVALIDOS' } });
    const salvar = { titulo: 'Dev', empresa: null, local: null, link: 'javascript:alert(1)', descricao: 'x' };
    const resposta = await chamar('/api/analisar/salvar', json, {}, JSON.stringify(salvar));
    expect(resposta.status).toBe(400);
    expect(JSON.stringify(resposta.corpo)).toContain('http://');
  });

  it('aceita salvar sem link', async () => {
    const corpo = JSON.stringify({ titulo: 'Dev', empresa: null, local: null, link: null, descricao: 'x' });
    const analise = { analisar: naoUsar, lerImagem: naoUsar, salvar: () => Promise.resolve({ vagaId: 1, jaExistia: false }) };
    expect((await chamar('/api/analisar/salvar', json, { analise }, corpo)).status).toBe(201);
  });

  it('responde 201 para vaga nova e 200 para vaga que já existia', async () => {
    const corpo = JSON.stringify({ titulo: 'Dev', empresa: null, local: null, link: 'https://exemplo.test/a', descricao: 'x' });
    const analise = (jaExistia: boolean) => ({ analisar: naoUsar, lerImagem: naoUsar, salvar: () => Promise.resolve({ vagaId: 1, jaExistia }) });
    expect((await chamar('/api/analisar/salvar', json, { analise: analise(false) }, corpo)).status).toBe(201);
    expect((await chamar('/api/analisar/salvar', json, { analise: analise(true) }, corpo)).status).toBe(200);
  });
});

describe('telegram', () => {
  it('recusa id de grupo que não é número', async () => {
    const resposta = await chamar('/api/telegram/grupos', { 'content-type': 'application/json' }, {}, JSON.stringify({ ids: ['abc'] }), 'PUT');
    expect(resposta.corpo).toMatchObject({ erro: { codigo: 'DADOS_INVALIDOS' } });
  });
});

describe('sincronização', () => {
  const json = { 'content-type': 'application/json' };
  const senha = 'senha-secreta-de-teste-123';

  it('recusa senha curta, sem repetir a senha na resposta', async () => {
    const resposta = await chamar('/api/sincronizacao/exportar', json, {}, JSON.stringify({ senha: 'curta-9xz', salvarNaPasta: false }));
    expect(resposta.status).toBe(400);
    expect(JSON.stringify(resposta.corpo)).toContain('12 caracteres');
    expect(JSON.stringify(resposta.corpo)).not.toContain('curta-9xz');
  });

  it('aceita um pacote maior que o limite das outras rotas', async () => {
    let recebido = 0;
    const sincronizacao = {
      estado: naoUsar,
      exportar: naoUsar,
      importar: (pedido: { origem: { tipo: string; conteudo?: string } }) => {
        recebido = pedido.origem.conteudo?.length ?? 0;
        return Promise.reject(new Error('parar aqui'));
      },
    };
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const conteudo = Buffer.alloc(2_000_000, 1).toString('base64');
    const corpo = JSON.stringify({ senha, substituir: false, origem: { tipo: 'arquivo', nome: 'radar.radar', conteudo } });
    await chamar('/api/sincronizacao/importar', json, { sincronizacao }, corpo);
    expect(recebido).toBe(conteudo.length);
  });

  it('não escreve a senha no log quando algo falha', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const sincronizacao = { estado: naoUsar, exportar: () => Promise.reject(new Error('disco cheio')), importar: naoUsar };
    const resposta = await chamar('/api/sincronizacao/exportar', json, { sincronizacao }, JSON.stringify({ senha, salvarNaPasta: false }));
    expect(resposta.status).toBe(500);
    expect(log).toHaveBeenCalled();
    expect(JSON.stringify(log.mock.calls)).not.toContain(senha);
    expect(JSON.stringify(resposta.corpo)).not.toContain(senha);
  });
});

// Conecta o radar à sua conta do Telegram, só para ler os grupos que você escolher na tela Sistema.
// Você digita tudo aqui no terminal. As chaves e a sessão ficam em dados/telegram, fora do Git,
// e nada do que você digita aparece de novo na tela nem nos logs.
import { resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { TelegramClient, tl } from '@mtcute/node';
import { carregarConfig } from '../infra/config';
import { criarArquivosTelegram, esquemaChaves, type ChavesTelegram } from '../modulos/telegram/arquivos';

const arquivos = criarArquivosTelegram(resolve(carregarConfig().pastaDados, 'telegram'));

async function pedirChaves(): Promise<ChavesTelegram> {
  const salvas = await arquivos.lerChaves();
  if (salvas) return salvas;
  console.log('Primeiro, as chaves do app que você criou em https://my.telegram.org (API development tools).');
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  try {
    for (;;) {
      const apiId = (await terminal.question('api_id (só números): ')).trim();
      const apiHash = (await terminal.question('api_hash (32 letras e números): ')).trim();
      const lidas = esquemaChaves.safeParse({ apiId, apiHash });
      if (lidas.success) {
        await arquivos.salvarChaves(lidas.data);
        console.log('Chaves salvas em dados/telegram/chaves.json.');
        return lidas.data;
      }
      console.log('Não parecem as chaves certas. Confira em my.telegram.org e digite de novo.');
    }
  } finally {
    terminal.close();
  }
}

function abrir(chaves: ChavesTelegram): TelegramClient {
  return new TelegramClient({
    apiId: chaves.apiId,
    apiHash: chaves.apiHash,
    storage: arquivos.caminhoDaSessao,
    disableUpdates: true,
    logLevel: 0,
  });
}

async function jaConectado(chaves: ChavesTelegram): Promise<boolean> {
  if (!arquivos.temSessao()) return false;
  const tg = abrir(chaves);
  try {
    await tg.connect();
    await tg.getMe();
    return true;
  } catch (erro) {
    if (tl.RpcError.is(erro) && erro.code === 401) return false;
    throw erro;
  } finally {
    await tg.destroy();
  }
}

async function entrar(): Promise<void> {
  const chaves = await pedirChaves();
  if (await jaConectado(chaves)) {
    console.log('O radar já está conectado ao Telegram. Para trocar de conta, use "Desconectar" na tela Sistema.');
    return;
  }
  // Sessão incompleta de uma tentativa anterior: começa do zero.
  await arquivos.apagarSessao();

  const tg = abrir(chaves);
  let conectou = false;
  try {
    await tg.start({
      phone: () => tg.input('Seu telefone, com + código do país e DDD (ex.: +55 61 9...): '),
      code: () => tg.input('Código que chegou no app do Telegram: '),
      password: () => tg.input('Senha da verificação em duas etapas (aparece enquanto você digita e não é guardada): '),
      codeSentCallback: () => {
        console.log('O Telegram mandou um código para o app no seu celular.');
      },
      invalidCodeCallback: (tipo) => {
        console.log(tipo === 'code' ? 'Código errado. Tente de novo.' : 'Senha errada. Tente de novo.');
      },
    });
    conectou = true;
    console.log('Conectado. Agora abra a tela Sistema do radar, clique em "Atualizar lista" e escolha os grupos.');
  } finally {
    await tg.destroy();
    if (!conectou) await arquivos.apagarSessao();
  }
}

try {
  await entrar();
} catch (erro) {
  // Só o código do erro do Telegram: a mensagem completa pode trazer o telefone.
  console.error(tl.RpcError.is(erro) ? `O Telegram recusou: ${erro.text}.` : 'Não foi possível conectar. Confira a internet e tente de novo.');
  process.exitCode = 1;
}

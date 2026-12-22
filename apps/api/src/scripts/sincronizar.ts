// Exporta ou importa os seus dados pelo terminal, como os botões da tela Sistema.
//   npm run sincronizar:exportar            grava o pacote em PASTA_SINCRONIZACAO
//   npm run sincronizar:importar            importa o pacote mais novo de PASTA_SINCRONIZACAO
//   npm run sincronizar:importar -- ARQUIVO importa um arquivo escolhido
//   ... -- --substituir                     descarta as mudanças deste computador (o backup é feito antes)
// A senha é pedida sem aparecer na tela e nunca é guardada.
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { SENHA_MINIMA, esquemaSenhaDoPacote } from '@radar/contratos';
import { carregarConfig } from '../infra/config';
import { ErroApi } from '../infra/erros';
import { criarPrisma } from '../infra/prisma';
import { criarBancoDaSincronizacao } from '../modulos/sincronizacao/banco';
import { criarArquivoDeEstado } from '../modulos/sincronizacao/estado';
import { criarServicoSincronizacao } from '../modulos/sincronizacao/servico';

// Lê do teclado sem mostrar os caracteres.
function perguntarSenha(pergunta: string): Promise<string> {
  const { stdin, stdout } = process;
  if (!stdin.isTTY) throw new Error('Rode este comando num terminal: a senha é digitada sem aparecer na tela.');
  stdout.write(pergunta);
  stdin.setRawMode(true);
  stdin.resume();
  stdin.setEncoding('utf8');
  return new Promise((resolver, rejeitar) => {
    let senha = '';
    const terminar = () => {
      stdin.setRawMode(false);
      stdin.pause();
      stdin.off('data', aoDigitar);
      stdout.write('\n');
    };
    const aoDigitar = (teclas: string) => {
      for (const tecla of teclas) {
        if (tecla === '\r' || tecla === '\n') {
          terminar();
          resolver(senha);
          return;
        }
        if (tecla === '\u0003') {
          terminar();
          rejeitar(new Error('Cancelado.'));
          return;
        }
        if (tecla === '\u007f' || tecla === '\b') {
          if (senha.length > 0) {
            senha = senha.slice(0, -1);
            stdout.write('\b \b');
          }
        } else if (tecla >= ' ') {
          senha += tecla;
          stdout.write('*');
        }
      }
    };
    stdin.on('data', aoDigitar);
  });
}

const [acao, ...resto] = process.argv.slice(2);
const substituir = resto.includes('--substituir');
// INIT_CWD é a pasta em que você digitou o comando: o npm roda o script em outra.
const escolhido = resto.find((arg) => !arg.startsWith('--'));
const arquivo = escolhido && resolve(process.env.INIT_CWD ?? process.cwd(), escolhido);
if (acao !== 'exportar' && acao !== 'importar') {
  console.error('Use: npm run sincronizar:exportar  ou  npm run sincronizar:importar [-- ARQUIVO] [--substituir]');
  process.exit(1);
}

const config = carregarConfig();
const prisma = criarPrisma(config.urlBanco);
const servico = criarServicoSincronizacao({
  banco: criarBancoDaSincronizacao(prisma),
  arquivoDeEstado: criarArquivoDeEstado(config.pastaDados),
  pastaDados: config.pastaDados,
  pasta: config.pastaSincronizacao,
});

try {
  if (acao === 'exportar') {
    if (!config.pastaSincronizacao) throw new Error('Configure PASTA_SINCRONIZACAO no .env, por exemplo a pasta do Google Drive.');
    console.log(
      `O pacote vai para ${config.pastaSincronizacao}, criptografado com a senha que você escolher (pelo menos ${SENHA_MINIMA} caracteres).`,
    );
    const senha = await perguntarSenha('Senha do pacote: ');
    const valida = esquemaSenhaDoPacote.safeParse(senha);
    if (!valida.success) throw new Error(valida.error.issues[0]?.message ?? 'Senha inválida.');
    if ((await perguntarSenha('Repita a senha: ')) !== senha) throw new Error('As duas senhas são diferentes. Nada foi exportado.');
    const resultado = await servico.exportar({ senha, salvarNaPasta: true });
    console.log(`Pacote gravado: ${resultado.caminho ?? resultado.arquivo}`);
  } else {
    if (arquivo && !existsSync(arquivo)) throw new Error(`Não achei o arquivo ${arquivo}.`);
    const origem = arquivo
      ? { tipo: 'arquivo' as const, nome: basename(arquivo), conteudo: (await readFile(arquivo)).toString('base64') }
      : { tipo: 'pasta' as const };
    if (!arquivo) {
      const { pacoteMaisRecente } = await servico.estado();
      if (!pacoteMaisRecente)
        throw new Error(
          config.pastaSincronizacao
            ? `Não há pacote em ${config.pastaSincronizacao}.`
            : 'Configure PASTA_SINCRONIZACAO no .env, ou passe o arquivo: npm run sincronizar:importar -- CAMINHO',
        );
      console.log(`Pacote mais novo da pasta: ${pacoteMaisRecente.arquivo}`);
    }
    const senha = await perguntarSenha('Senha do pacote: ');
    const resultado = await servico.importar({ senha, substituir, origem });
    if (resultado.jaEstavaIgual) console.log('Os seus dados já eram iguais aos do pacote. Nada foi trocado.');
    else console.log(`Importado: ${resultado.arquivo}. O banco de antes ficou em ${resultado.backup ?? 'dados/backups'}.`);
  }
} catch (erro) {
  console.error(erro instanceof ErroApi || erro instanceof Error ? erro.message : 'Algo falhou.');
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}

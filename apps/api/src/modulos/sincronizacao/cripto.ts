import { createCipheriv, createDecipheriv, randomBytes, scrypt } from 'node:crypto';

// Formato do arquivo .radar:
//   "RADARPKG" (8 bytes) | versão (1) | log2 N, r e p do scrypt (3) | sal (16) | IV (12) | texto cifrado | tag do GCM (16)
// O cabeçalho entra como dado autenticado: mudar um byte dele, como os parâmetros do scrypt, também invalida o pacote.
// A chave vem da senha pelo scrypt e só existe na memória. Nem a senha nem a chave são gravadas.

const MAGICO = Buffer.from('RADARPKG', 'ascii');
const VERSAO = 1;
const TAMANHO_CABECALHO = MAGICO.length + 1 + 3 + 16 + 12;
const TAMANHO_TAG = 16;

/** N = 2^17, r = 8, p = 1: o mínimo que a OWASP recomenda para o scrypt. Usa 128 MB e cerca de meio segundo. */
export const PARAMETROS_PADRAO = { log2N: 17, r: 8, p: 1 } as const;
type Parametros = { log2N: number; r: number; p: number };

export class SenhaOuPacoteInvalido extends Error {}

function derivarChave(senha: string, sal: Buffer, { log2N, r, p }: Parametros): Promise<Buffer> {
  const N = 2 ** log2N;
  return new Promise((resolver, rejeitar) => {
    // maxmem acima dos 128 * N * r bytes que o scrypt usa; o padrão do Node (32 MB) é menor que isso.
    scrypt(senha.normalize('NFC'), sal, 32, { N, r, p, maxmem: 256 * N * r }, (erro, chave) => (erro ? rejeitar(erro) : resolver(chave)));
  });
}

export async function selar(dados: Buffer, senha: string, parametros: Parametros = PARAMETROS_PADRAO): Promise<Buffer> {
  const sal = randomBytes(16);
  const iv = randomBytes(12);
  const cabecalho = Buffer.concat([MAGICO, Buffer.from([VERSAO, parametros.log2N, parametros.r, parametros.p]), sal, iv]);
  const chave = await derivarChave(senha, sal, parametros);
  const cifra = createCipheriv('aes-256-gcm', chave, iv);
  cifra.setAAD(cabecalho);
  const cifrado = Buffer.concat([cifra.update(dados), cifra.final()]);
  return Buffer.concat([cabecalho, cifrado, cifra.getAuthTag()]);
}

export function ehPacote(conteudo: Buffer): boolean {
  return conteudo.length >= TAMANHO_CABECALHO + TAMANHO_TAG && conteudo.subarray(0, MAGICO.length).equals(MAGICO);
}

export async function abrir(pacote: Buffer, senha: string): Promise<Buffer> {
  if (!ehPacote(pacote)) throw new SenhaOuPacoteInvalido('Este arquivo não é um pacote do Radar de Vagas.');
  const versao = pacote[8];
  const [log2N = 0, r = 0, p = 0] = pacote.subarray(9, 12);
  if (versao !== VERSAO) throw new SenhaOuPacoteInvalido('Este pacote é de outra versão do Radar de Vagas. Atualize os dois computadores.');
  // Limita o custo: um arquivo forjado não pode pedir gigabytes de memória.
  if (log2N < 15 || log2N > 20 || r < 1 || r > 16 || p < 1 || p > 4) throw new SenhaOuPacoteInvalido('O pacote está corrompido.');
  const cabecalho = pacote.subarray(0, TAMANHO_CABECALHO);
  const sal = pacote.subarray(12, 28);
  const iv = pacote.subarray(28, 40);
  const tag = pacote.subarray(pacote.length - TAMANHO_TAG);
  const chave = await derivarChave(senha, sal, { log2N, r, p });
  const decifra = createDecipheriv('aes-256-gcm', chave, iv);
  decifra.setAAD(cabecalho);
  decifra.setAuthTag(tag);
  try {
    return Buffer.concat([decifra.update(pacote.subarray(TAMANHO_CABECALHO, pacote.length - TAMANHO_TAG)), decifra.final()]);
  } catch {
    // O GCM não diz se foi a senha ou o arquivo: os dois dão a mesma falha de autenticação.
    throw new SenhaOuPacoteInvalido('Senha errada, ou o pacote foi alterado ou corrompido.');
  }
}

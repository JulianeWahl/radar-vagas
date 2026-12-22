import { describe, expect, it } from 'vitest';
import { SenhaOuPacoteInvalido, abrir, ehPacote, selar } from './cripto';

const SENHA = 'uma senha longa de teste';
const RAPIDO = { log2N: 15, r: 8, p: 1 };

describe('criptografia do pacote', () => {
  it('fecha e abre com os parâmetros padrão (AES-256-GCM, scrypt N=2^17)', async () => {
    const dados = Buffer.from('candidaturas da Ana Exemplo');
    const pacote = await selar(dados, SENHA);
    expect(ehPacote(pacote)).toBe(true);
    expect(pacote[9]).toBe(17);
    expect(pacote.includes(dados)).toBe(false);
    expect(pacote.includes(Buffer.from(SENHA))).toBe(false);
    expect(await abrir(pacote, SENHA)).toEqual(dados);
  });

  it('cada pacote tem sal e IV novos', async () => {
    const dados = Buffer.from('mesmo conteúdo');
    const [a, b] = await Promise.all([selar(dados, SENHA, RAPIDO), selar(dados, SENHA, RAPIDO)]);
    expect(a.subarray(12, 40).equals(b.subarray(12, 40))).toBe(false);
  });

  it('recusa senha errada', async () => {
    const pacote = await selar(Buffer.from('x'), SENHA, RAPIDO);
    await expect(abrir(pacote, 'outra senha qualquer')).rejects.toThrow(SenhaOuPacoteInvalido);
  });

  it('recusa um byte mudado no conteúdo, na tag ou no cabeçalho', async () => {
    const pacote = await selar(Buffer.from('conteúdo de teste'), SENHA, RAPIDO);
    for (const posicao of [pacote.length - 20, pacote.length - 1, 15, 30]) {
      const mexido = Buffer.from(pacote);
      mexido[posicao] = (mexido[posicao] ?? 0) ^ 1;
      await expect(abrir(mexido, SENHA)).rejects.toThrow(SenhaOuPacoteInvalido);
    }
  });

  it('recusa parâmetros do scrypt fora do limite, sem tentar abrir', async () => {
    const pacote = await selar(Buffer.from('x'), SENHA, RAPIDO);
    const caro = Buffer.from(pacote);
    caro[9] = 30;
    await expect(abrir(caro, SENHA)).rejects.toThrow('corrompido');
  });

  it('recusa um arquivo que não é pacote', async () => {
    await expect(abrir(Buffer.from('%PDF-1.7 qualquer coisa que não é pacote'), SENHA)).rejects.toThrow('não é um pacote');
  });
});

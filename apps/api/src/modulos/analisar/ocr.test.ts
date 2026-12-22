import { readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { extrairVagas } from '../../dominio/extrair';
import { criarLeitorDeImagem, formatoDaImagem } from './ocr';

describe('formatoDaImagem', () => {
  it('reconhece pelos primeiros bytes, não pelo nome', async () => {
    expect(formatoDaImagem(await readFile(join(import.meta.dirname, 'amostras/print-ficticio.png')))).toBe('png');
    expect(formatoDaImagem(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBe('jpeg');
    expect(formatoDaImagem(Buffer.from('RIFF0000WEBPVP8 ', 'latin1'))).toBe('webp');
    expect(formatoDaImagem(Buffer.from('%PDF-1.7'))).toBeNull();
  });
});

describe('leitura do print', () => {
  // Roda o Tesseract de verdade, com os idiomas dos pacotes instalados.
  it('lê o print fictício em português e encontra a vaga', { timeout: 60_000 }, async () => {
    const ler = criarLeitorDeImagem(join(tmpdir(), 'radar-ocr-teste'));
    const texto = await ler(await readFile(join(import.meta.dirname, 'amostras/print-ficticio.png')));
    expect(texto).toContain('Desenvolvedora Front-end Júnior');
    expect(texto).toContain('https://vagas.exemplo.test/jobs/7');
    expect(extrairVagas(texto)).toMatchObject([
      { titulo: 'Desenvolvedora Front-end Júnior', empresa: 'Loja Fictícia', local: 'Remoto', link: 'https://vagas.exemplo.test/jobs/7' },
    ]);
  });

  it('recusa arquivo que não é imagem', async () => {
    await expect(criarLeitorDeImagem(join(tmpdir(), 'radar-ocr-teste'))(Buffer.from('%PDF-1.7 texto'))).rejects.toMatchObject({ codigo: 'IMAGEM_NAO_ACEITA' });
  });
});

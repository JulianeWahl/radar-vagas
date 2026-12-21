import { expect, it } from 'vitest';
import { detectarFormato } from './curriculo';

const zip = (...nomes: string[]) => Buffer.from(`PK\u0003\u0004${nomes.join('PK\u0003\u0004')}`, 'latin1');

it.each([
  ['PDF', Buffer.from('%PDF-1.7\n...'), 'pdf'],
  ['DOCX', zip('[Content_Types].xml', 'word/document.xml'), 'docx'],
  ['ZIP comum', zip('foto.png'), null],
  ['planilha', zip('[Content_Types].xml', 'xl/workbook.xml'), null],
  ['HTML que cita PDF', Buffer.from('<html>%PDF-1.7'), null],
  ['programa', Buffer.from('MZ\u0090'), null],
  ['vazio', Buffer.alloc(0), null],
])('%s', (_nome, conteudo, esperado) => expect(detectarFormato(conteudo)).toBe(esperado));

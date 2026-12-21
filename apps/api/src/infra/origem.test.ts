import type { NextFunction, Request, Response } from 'express';
import { describe, expect, it } from 'vitest';
import { ErroApi } from './erros';
import { exigirOrigemLocal } from './origem';

function passar(portaSite: number, origin: string): ErroApi | 'passou' {
  const pedido = { headers: { host: '127.0.0.1:3333', origin } } as unknown as Request;
  let chamadas = 0;
  const seguir: NextFunction = () => {
    chamadas++;
  };
  try {
    exigirOrigemLocal(portaSite)(pedido, {} as Response, seguir);
  } catch (erro) {
    if (erro instanceof ErroApi) return erro;
    throw erro;
  }
  return chamadas === 1 ? 'passou' : new ErroApi(500, 'NAO_CHAMOU_NEXT', '');
}

describe('exigirOrigemLocal com outra porta do site', () => {
  it('aceita o site na porta configurada', () => {
    expect(passar(5180, 'http://127.0.0.1:5180')).toBe('passou');
  });

  it('recusa a porta padrão quando o site mudou de porta', () => {
    expect(passar(5180, 'http://127.0.0.1:5173')).toMatchObject({ status: 403, codigo: 'ORIGEM_NAO_PERMITIDA' });
  });
});

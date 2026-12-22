import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { nomeDoBanco, recusarNoBancoReal } from './trava-do-prisma';

const REAL = 'postgresql://ana:segredo@127.0.0.1:5432/radar_vagas';
const TESTE = 'postgresql://ana:segredo@127.0.0.1:5432/radar_vagas_teste';

describe('trava do banco real', () => {
  it.each([['migrate', 'dev'], ['migrate', 'dev', '--create-only', '--name', 'x'], ['migrate', 'reset', '--force'], ['db', 'push'], ['--schema', 'x', 'db', 'execute'], ['migrate', 'resolve']])(
    'recusa prisma %s no radar_vagas',
    (...argumentos) => {
      expect(recusarNoBancoReal(argumentos, REAL)).toMatch(/Recusado/);
    },
  );

  it('deixa migrate deploy, generate e status rodarem no banco real', () => {
    for (const argumentos of [['migrate', 'deploy'], ['generate'], ['migrate', 'status'], ['validate']]) {
      expect(recusarNoBancoReal(argumentos, REAL)).toBeNull();
    }
  });

  it('deixa tudo rodar em outro banco, mesmo com nome parecido', () => {
    expect(recusarNoBancoReal(['migrate', 'dev'], TESTE)).toBeNull();
    expect(recusarNoBancoReal(['migrate', 'reset'], 'postgresql://a:b@127.0.0.1:5432/radar_demo')).toBeNull();
    expect(recusarNoBancoReal(['migrate', 'dev'], '')).toBeNull();
  });

  it('lê o nome do banco com parâmetros no endereço', () => {
    expect(nomeDoBanco(`${REAL}?schema=public`)).toBe('radar_vagas');
    expect(nomeDoBanco('não é endereço')).toBeNull();
  });

  // O Prisma de verdade, com o endereço numa porta fechada: se a trava falhasse, ele só não conectaria.
  it('o prisma recusa migrate reset no radar_vagas antes de conectar', () => {
    const prisma = createRequire(import.meta.url).resolve('prisma/build/index.js');
    const resultado = spawnSync(process.execPath, [prisma, 'migrate', 'reset', '--force'], {
      cwd: resolve(import.meta.dirname, '../..'),
      env: { ...process.env, DATABASE_URL: 'postgresql://ana:segredo@127.0.0.1:1/radar_vagas' },
      encoding: 'utf8',
      timeout: 60_000,
    });
    expect(resultado.status).not.toBe(0);
    expect(resultado.stderr + resultado.stdout).toContain('Recusado: "prisma migrate reset" não roda no radar_vagas');
  }, 70_000);
});

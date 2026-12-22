import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ID_DA_EXTENSAO } from '@radar/contratos';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';

const manifesto = z
  .object({
    key: z.string(),
    permissions: z.array(z.string()),
    host_permissions: z.array(z.string()),
    content_scripts: z.unknown().optional(),
  })
  .parse(JSON.parse(readFileSync(resolve(import.meta.dirname, '../public/manifest.json'), 'utf8')));

describe('manifesto', () => {
  // O Chrome tira o ID dos primeiros 16 bytes do SHA-256 da chave pública, com as letras de a a p.
  it('a chave pública dá o ID que a API aceita', () => {
    const hash = createHash('sha256').update(Buffer.from(manifesto.key, 'base64')).digest('hex').slice(0, 32);
    const id = [...hash].map((c) => String.fromCharCode(97 + parseInt(c, 16))).join('');
    expect(id).toBe(ID_DA_EXTENSAO);
  });

  it('pede só as permissões combinadas, sem acesso permanente a sites', () => {
    expect(manifesto.permissions.toSorted()).toEqual(['activeTab', 'scripting', 'sidePanel', 'storage']);
    expect(manifesto.host_permissions).toEqual(['http://127.0.0.1/*']);
    expect(manifesto.content_scripts).toBeUndefined();
  });
});

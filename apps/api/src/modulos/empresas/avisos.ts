import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { z } from 'zod';

/** O "Me avisar" escolhido na tela, por chave da empresa. Fica em dados/, fora do Git. */
export type AvisosDeEmpresas = {
  ler(): Promise<Record<string, boolean>>;
  gravar(chave: string, ligado: boolean): Promise<void>;
};

const esquema = z.record(z.string(), z.boolean());

export function criarAvisosDeEmpresas(caminho: string): AvisosDeEmpresas {
  async function ler(): Promise<Record<string, boolean>> {
    try {
      const lido = esquema.safeParse(JSON.parse(await readFile(caminho, 'utf8')));
      // Um arquivo estragado não derruba a tela: vale o que está no empresas.json até a próxima escolha.
      return lido.success ? lido.data : {};
    } catch {
      return {};
    }
  }
  // Duas escolhas seguidas não podem gravar uma por cima da outra.
  let fila: Promise<unknown> = Promise.resolve();
  return {
    ler,
    gravar(chave, ligado) {
      const resultado = fila.then(async () => {
        const atuais = await ler();
        const temporario = `${caminho}.gravando`;
        await mkdir(dirname(caminho), { recursive: true });
        await writeFile(temporario, `${JSON.stringify({ ...atuais, [chave]: ligado }, null, 2)}\n`);
        await rename(temporario, caminho);
      });
      fila = resultado.catch(() => undefined);
      return resultado;
    },
  };
}

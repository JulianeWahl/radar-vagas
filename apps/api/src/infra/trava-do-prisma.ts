// Trava do banco real: comandos do Prisma que criam ou mudam migrações, ou mexem no banco por fora delas,
// se recusam a rodar no radar_vagas. Nele, só "migrate deploy" aplica migrações prontas.
// Roda no prisma.config.ts, que o Prisma carrega antes de qualquer comando, também no "npx prisma".

export const BANCO_REAL = 'radar_vagas';

const PROIBIDOS_NO_REAL = new Set(['migrate dev', 'migrate reset', 'migrate resolve', 'db push', 'db execute']);

/** O nome do banco no DATABASE_URL, ou null se o endereço não for válido. */
export function nomeDoBanco(url: string): string | null {
  if (!URL.canParse(url)) return null;
  return decodeURIComponent(new URL(url).pathname.replace(/^\//, '')) || null;
}

// Opções que levam um valor em seguida, como --schema prisma/schema.prisma.
const COM_VALOR = new Set(['--schema', '--config', '--name', '-n', '--url', '--file', '--datasource']);

function semOpcoes(argumentos: string[]): string[] {
  return argumentos.filter((arg, i) => !arg.startsWith('-') && !COM_VALOR.has(argumentos[i - 1] ?? ''));
}

/** A mensagem de recusa, ou null quando o comando pode rodar. */
export function recusarNoBancoReal(argumentos: string[], url: string): string | null {
  const [grupo = '', comando = ''] = semOpcoes(argumentos);
  const pedido = `${grupo} ${comando}`;
  if (!PROIBIDOS_NO_REAL.has(pedido) || nomeDoBanco(url) !== BANCO_REAL) return null;
  return [
    `Recusado: "prisma ${pedido}" não roda no ${BANCO_REAL}, o seu banco real.`,
    'Nele, só "prisma migrate deploy" aplica migrações prontas.',
    'Para criar uma migração, aponte DATABASE_URL para um banco de teste antes, por exemplo:',
    '  DATABASE_URL=postgresql://USUARIO:SENHA@127.0.0.1:5432/radar_demo npm run migracao -w @radar/api',
  ].join('\n');
}

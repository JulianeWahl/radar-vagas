import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../gerado/prisma/client';

export function criarPrisma(urlBanco: string): PrismaClient {
  // O pg não tem tempo limite de conexão por padrão; sem isto, /saude ficaria pendurada.
  const adapter = new PrismaPg({ connectionString: urlBanco, connectionTimeoutMillis: 3000 });
  return new PrismaClient({ adapter });
}

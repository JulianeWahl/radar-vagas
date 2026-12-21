import { z } from 'zod';
import { esquemaAvaliacao } from './avaliacao';

export const esquemaNivel = z.enum(['estagio', 'trainee', 'junior', 'inicial', 'pleno', 'senior', 'especialista']);
export const esquemaModelo = z.enum(['remoto', 'hibrido', 'presencial']);
export const esquemaSituacao = z.enum(['nova', 'pulada', 'autorizada']);

export type Nivel = z.infer<typeof esquemaNivel>;
export type Modelo = z.infer<typeof esquemaModelo>;

export const esquemaVaga = z.object({
  id: z.number().int(),
  fonte: z.string(),
  url: z.string(),
  titulo: z.string(),
  empresa: z.string().nullable(),
  local: z.string().nullable(),
  modelo: esquemaModelo.nullable(),
  niveis: z.array(esquemaNivel),
  tags: z.array(z.string()),
  descricao: z.string(),
  publicadaEm: z.iso.datetime().nullable(),
  criadaEm: z.iso.datetime(),
  situacao: esquemaSituacao,
  salario: z.string().nullable(),
  pais: z.string().nullable(),
  ...esquemaAvaliacao.shape,
});

export type Vaga = z.infer<typeof esquemaVaga>;

export const esquemaNovaVaga = z.object({
  url: z
    .string()
    .trim()
    .max(2000, 'O link é longo demais.')
    .pipe(z.url({ protocol: /^https?$/, error: 'Cole um link completo, começando com http:// ou https://.' })),
  titulo: z.string().trim().min(1, 'Informe o título da vaga.').max(300, 'Use até 300 caracteres.'),
  empresa: z.string().trim().max(200, 'Use até 200 caracteres.').optional(),
  descricao: z.string().trim().min(1, 'Cole a descrição da vaga.').max(50_000, 'Use até 50 mil caracteres.'),
});

export type NovaVaga = z.infer<typeof esquemaNovaVaga>;

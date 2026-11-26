import { z } from 'zod';

const nome = z.string().trim().min(1);
const email = z.string().trim().toLowerCase().email();
const senha = z.string().min(8).refine(
  (value) => Buffer.byteLength(value, 'utf8') <= 72,
  'A senha deve ter até 72 bytes em UTF-8.',
);

export const cadastroSchema = z.object({ nome, email, senha }).strict();
export const loginSchema = cadastroSchema.pick({ email: true, senha: true });

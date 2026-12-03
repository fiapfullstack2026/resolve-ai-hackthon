import { z } from 'zod';

const nome = z.string().trim().min(1);
const email = z.string().trim().toLowerCase().email();
const senha = z.string().min(8).refine(
  (value) => Buffer.byteLength(value, 'utf8') <= 72,
  'A senha deve ter até 72 bytes em UTF-8.',
);
const condominio = z.string().trim().min(1).max(100);
const unidade = z.string().trim().min(1).max(20);

/** Dados comuns a qualquer conta. O seed do GESTOR usa este schema. */
export const contaSchema = z.object({ nome, email, senha }).strict();
/** Cadastro público: contas SOLICITANTE informam também o condomínio e a unidade. */
export const cadastroSchema = contaSchema.extend({ condominio, bloco: unidade, apartamento: unidade }).strict();
export const loginSchema = contaSchema.pick({ email: true, senha: true });

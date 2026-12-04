import { z } from 'zod';

const nome = z.string().trim().min(1);
const email = z.string().trim().toLowerCase().email();
const senha = z.string().min(8).refine(
  (value) => Buffer.byteLength(value, 'utf8') <= 72,
  'A senha deve ter até 72 bytes em UTF-8.',
);
const nomeDoCondominio = z.string().trim().min(1).max(100);
// Tamanho folgado: o convite gerado tem 32 caracteres. O valor real é conferido contra o hash no servidor.
const codigoConvite = z.string().trim().min(1).max(128);
const unidade = z.string().trim().min(1).max(20);

/** Dados comuns a qualquer conta. O seed do GESTOR usa este schema. */
export const contaSchema = z.object({ nome, email, senha }).strict();
/** Cadastro público: o SOLICITANTE informa o convite do condomínio e a unidade. O condomínio é resolvido pelo servidor. */
export const cadastroSchema = contaSchema.extend({ codigoConvite, bloco: unidade, apartamento: unidade }).strict();
/** Seed de condomínio: nome do condomínio e, opcionalmente, a rotação do convite. */
export const condominioSeedSchema = z.object({
  nome: nomeDoCondominio,
  rotacionar: z.enum(['true', 'false']).default('false').transform((valor) => valor === 'true'),
}).strict();
/** Seed de gestor: nomes dos condomínios separados por vírgula (ao menos um, sem repetição). */
export const condominiosDoGestorSchema = z.string()
  .transform((valor) => [...new Set(valor.split(',').map((nome) => nome.trim()).filter(Boolean))])
  .pipe(z.array(nomeDoCondominio).min(1));
export const loginSchema = contaSchema.pick({ email: true, senha: true });
/** Pedido de redefinição: só o e-mail. */
export const esqueciSenhaSchema = contaSchema.pick({ email: true }).strict();
// Tamanho folgado: o token gerado tem 43 caracteres. O valor real é conferido contra o hash no servidor.
const tokenDeRedefinicao = z.string().trim().min(1).max(256);
/** Redefinição: token do e-mail e nova senha, com a mesma regra do cadastro. */
export const redefinirSenhaSchema = contaSchema.pick({ senha: true }).extend({ token: tokenDeRedefinicao }).strict();

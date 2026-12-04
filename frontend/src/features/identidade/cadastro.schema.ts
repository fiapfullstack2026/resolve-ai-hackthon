import { z } from 'zod';

// Espelha backend/src/features/identidade/identidade.schemas.ts. A API continua sendo a validação final.
const bytesUtf8 = (valor: string) => new TextEncoder().encode(valor).length;
const unidade = (vazio: string, rotulo: string) => z.string().trim()
  .min(1, vazio)
  .max(20, `${rotulo} deve ter até 20 caracteres.`);

/** Regra da senha, igual à da API. Usada no cadastro e na redefinição de senha. */
export const senhaDoFormulario = z.string()
  .min(8, 'A senha deve ter pelo menos 8 caracteres.')
  .refine((valor) => bytesUtf8(valor) <= 72, 'A senha é longa demais (até 72 bytes).');

export const cadastroFormSchema = z.object({
  nome: z.string().trim().min(1, 'Informe seu nome.'),
  email: z.string().trim().toLowerCase().min(1, 'Informe seu e-mail.')
    .pipe(z.string().email('Informe um e-mail válido.')),
  codigoConvite: z.string().trim()
    .min(1, 'Informe o código de convite.')
    .max(128, 'O código de convite é longo demais.'),
  bloco: unidade('Informe o bloco.', 'O bloco'),
  apartamento: unidade('Informe o apartamento.', 'O apartamento'),
  senha: senhaDoFormulario,
  confirmarSenha: z.string().min(1, 'Confirme sua senha.'),
}).refine((dados) => dados.senha === dados.confirmarSenha, {
  path: ['confirmarSenha'],
  message: 'As senhas não conferem.',
});

export type CadastroForm = z.input<typeof cadastroFormSchema>;
export type CadastroFormValido = z.output<typeof cadastroFormSchema>;

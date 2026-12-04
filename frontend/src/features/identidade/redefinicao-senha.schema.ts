import { z } from 'zod';
import { senhaDoFormulario } from './cadastro.schema';

export const esqueciSenhaFormSchema = z.object({
  email: z.string().trim().toLowerCase().min(1, 'Informe seu e-mail.')
    .pipe(z.string().email('Informe um e-mail válido.')),
});

export const redefinirSenhaFormSchema = z.object({
  senha: senhaDoFormulario,
  confirmarSenha: z.string().min(1, 'Confirme sua nova senha.'),
}).refine((dados) => dados.senha === dados.confirmarSenha, {
  path: ['confirmarSenha'],
  message: 'As senhas não conferem.',
});

export type EsqueciSenhaForm = z.input<typeof esqueciSenhaFormSchema>;
export type EsqueciSenhaFormValido = z.output<typeof esqueciSenhaFormSchema>;
export type RedefinirSenhaForm = z.input<typeof redefinirSenhaFormSchema>;
export type RedefinirSenhaFormValido = z.output<typeof redefinirSenhaFormSchema>;

/** Lê o token do fragmento do link do e-mail (`#token=...`). Vazio quando ausente. */
export function lerTokenDoFragmento(fragmento: string) {
  return new URLSearchParams(fragmento.replace(/^#/, '')).get('token')?.trim() ?? '';
}

import { z } from 'zod';

// Só confere o que falta no formulário. Quem decide se as credenciais valem é a API.
export const loginFormSchema = z.object({
  email: z.string().trim().toLowerCase().min(1, 'Informe seu e-mail.')
    .pipe(z.string().email('Informe um e-mail válido.')),
  senha: z.string().min(1, 'Informe sua senha.'),
});

export type LoginForm = z.input<typeof loginFormSchema>;
export type LoginFormValido = z.output<typeof loginFormSchema>;

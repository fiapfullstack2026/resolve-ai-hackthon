import { describe, expect, it } from 'vitest';
import { loginFormSchema } from './login.schema';

const mensagens = (entrada: unknown) => {
  const resultado = loginFormSchema.safeParse(entrada);
  return resultado.success ? {} : resultado.error.flatten().fieldErrors;
};

describe('loginFormSchema', () => {
  it('aceita e-mail e senha e normaliza o e-mail como a API', () => {
    expect(loginFormSchema.parse({ email: ' ANA@Example.COM ', senha: 'senha-segura' }))
      .toEqual({ email: 'ana@example.com', senha: 'senha-segura' });
  });

  it('exige e-mail e senha com mensagens em português', () => {
    expect(mensagens({ email: ' ', senha: '' })).toEqual({
      email: ['Informe seu e-mail.'],
      senha: ['Informe sua senha.'],
    });
  });

  it('rejeita e-mail inválido', () => {
    expect(mensagens({ email: 'ana.example.com', senha: 'x' }).email).toEqual(['Informe um e-mail válido.']);
  });

  it('não altera a senha digitada, nem os espaços', () => {
    expect(loginFormSchema.parse({ email: 'ana@example.com', senha: ' senha ' }).senha).toBe(' senha ');
  });
});

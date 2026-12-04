import { describe, expect, it } from 'vitest';
import { esqueciSenhaFormSchema, lerTokenDoFragmento, redefinirSenhaFormSchema } from './redefinicao-senha.schema';

describe('esqueciSenhaFormSchema', () => {
  it('normaliza o e-mail e valida o formato', () => {
    expect(esqueciSenhaFormSchema.parse({ email: ' ANA@Example.com ' })).toEqual({ email: 'ana@example.com' });
    expect(esqueciSenhaFormSchema.safeParse({ email: '' }).error?.issues[0].message).toBe('Informe seu e-mail.');
    expect(esqueciSenhaFormSchema.safeParse({ email: 'ana' }).error?.issues[0].message).toBe('Informe um e-mail válido.');
  });
});

describe('redefinirSenhaFormSchema', () => {
  it('aceita senhas iguais com a regra do cadastro', () => {
    expect(redefinirSenhaFormSchema.safeParse({ senha: 'nova-senha-123', confirmarSenha: 'nova-senha-123' }).success).toBe(true);
  });

  it('recusa senha curta, acima de 72 bytes e confirmação diferente', () => {
    expect(redefinirSenhaFormSchema.safeParse({ senha: '1234567', confirmarSenha: '1234567' }).error?.issues[0].message)
      .toBe('A senha deve ter pelo menos 8 caracteres.');
    expect(redefinirSenhaFormSchema.safeParse({ senha: 'é'.repeat(37), confirmarSenha: 'é'.repeat(37) }).error?.issues[0].message)
      .toBe('A senha é longa demais (até 72 bytes).');
    const diferente = redefinirSenhaFormSchema.safeParse({ senha: 'nova-senha-123', confirmarSenha: 'outra-senha-123' });
    expect(diferente.error?.issues[0]).toMatchObject({ path: ['confirmarSenha'], message: 'As senhas não conferem.' });
    expect(redefinirSenhaFormSchema.safeParse({ senha: 'nova-senha-123', confirmarSenha: '' }).error?.issues[0].message)
      .toBe('Confirme sua nova senha.');
  });
});

describe('lerTokenDoFragmento', () => {
  it('lê o token do fragmento do link', () => {
    expect(lerTokenDoFragmento('#token=abc-DEF_123')).toBe('abc-DEF_123');
    expect(lerTokenDoFragmento('token=abc')).toBe('abc');
  });

  it('devolve vazio sem token', () => {
    expect(lerTokenDoFragmento('')).toBe('');
    expect(lerTokenDoFragmento('#')).toBe('');
    expect(lerTokenDoFragmento('#outro=1')).toBe('');
    expect(lerTokenDoFragmento('#token=')).toBe('');
  });
});

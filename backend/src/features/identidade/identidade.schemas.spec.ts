import { describe, expect, it } from 'vitest';
import { cadastroSchema, contaSchema, loginSchema } from './identidade.schemas.js';

const valido = {
  nome: 'Ana Silva',
  email: 'ana@example.com',
  condominio: 'Residencial Aurora',
  bloco: 'B',
  apartamento: '204',
  senha: 'senha-segura',
};

describe('cadastroSchema', () => {
  it('aceita um cadastro válido e normaliza nome e e-mail', () => {
    const resultado = cadastroSchema.parse({
      ...valido, nome: '  Ana Silva ', email: ' ANA@Example.COM ', condominio: ' Residencial Aurora ', bloco: ' B ', apartamento: ' 204 ',
    });
    expect(resultado).toEqual(valido);
  });

  it.each(['nome', 'email', 'condominio', 'bloco', 'apartamento', 'senha'] as const)('rejeita cadastro sem %s', (campo) => {
    const { [campo]: _removido, ...entrada } = valido;
    expect(cadastroSchema.safeParse(entrada).success).toBe(false);
  });

  it('rejeita nome em branco', () => {
    expect(cadastroSchema.safeParse({ ...valido, nome: '   ' }).success).toBe(false);
  });

  it.each(['bloco', 'apartamento'] as const)('exige %s preenchido com até 20 caracteres', (campo) => {
    expect(cadastroSchema.safeParse({ ...valido, [campo]: '   ' }).success).toBe(false);
    expect(cadastroSchema.safeParse({ ...valido, [campo]: 'x'.repeat(20) }).success).toBe(true);
    expect(cadastroSchema.safeParse({ ...valido, [campo]: 'x'.repeat(21) }).success).toBe(false);
  });

  it('exige condominio preenchido com até 100 caracteres', () => {
    expect(cadastroSchema.safeParse({ ...valido, condominio: '   ' }).success).toBe(false);
    expect(cadastroSchema.safeParse({ ...valido, condominio: 'x'.repeat(100) }).success).toBe(true);
    expect(cadastroSchema.safeParse({ ...valido, condominio: 'x'.repeat(101) }).success).toBe(false);
  });

  it('rejeita e-mail inválido', () => {
    expect(cadastroSchema.safeParse({ ...valido, email: 'ana.example.com' }).success).toBe(false);
  });

  it('exige senha com pelo menos 8 caracteres', () => {
    expect(cadastroSchema.safeParse({ ...valido, senha: '1234567' }).success).toBe(false);
    expect(cadastroSchema.safeParse({ ...valido, senha: '12345678' }).success).toBe(true);
  });

  it('limita a senha a 72 bytes em UTF-8', () => {
    expect(cadastroSchema.safeParse({ ...valido, senha: 'a'.repeat(72) }).success).toBe(true);
    expect(cadastroSchema.safeParse({ ...valido, senha: 'a'.repeat(73) }).success).toBe(false);
    // "é" ocupa 2 bytes: 36 caracteres = 72 bytes, 37 = 74 bytes.
    expect(cadastroSchema.safeParse({ ...valido, senha: 'é'.repeat(36) }).success).toBe(true);
    expect(cadastroSchema.safeParse({ ...valido, senha: 'é'.repeat(37) }).success).toBe(false);
  });

  it('rejeita campos extras, como a tentativa de escolher o perfil', () => {
    expect(cadastroSchema.safeParse({ ...valido, perfil: 'GESTOR' }).success).toBe(false);
  });
});

describe('contaSchema (seed do GESTOR)', () => {
  it('aceita conta sem unidade e rejeita campos de unidade', () => {
    const { condominio: _c, bloco: _b, apartamento: _a, ...conta } = valido;
    expect(contaSchema.safeParse(conta).success).toBe(true);
    expect(contaSchema.safeParse(valido).success).toBe(false);
  });
});

describe('loginSchema', () => {
  const credenciais = { email: 'ana@example.com', senha: 'senha-segura' };

  it('aceita e-mail e senha e normaliza o e-mail', () => {
    expect(loginSchema.parse({ ...credenciais, email: ' ANA@Example.COM ' })).toEqual(credenciais);
  });

  it.each(['email', 'senha'] as const)('rejeita login sem %s', (campo) => {
    const { [campo]: _removido, ...entrada } = credenciais;
    expect(loginSchema.safeParse(entrada).success).toBe(false);
  });

  it('rejeita e-mail inválido e senha fora de 8 a 72 bytes, como no contrato', () => {
    expect(loginSchema.safeParse({ ...credenciais, email: 'ana' }).success).toBe(false);
    expect(loginSchema.safeParse({ ...credenciais, senha: '1234567' }).success).toBe(false);
    expect(loginSchema.safeParse({ ...credenciais, senha: 'a'.repeat(73) }).success).toBe(false);
  });

  it('rejeita campos extras', () => {
    expect(loginSchema.safeParse({ ...credenciais, perfil: 'GESTOR' }).success).toBe(false);
  });
});

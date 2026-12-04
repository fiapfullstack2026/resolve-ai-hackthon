import { describe, expect, it } from 'vitest';
import { cadastroFormSchema } from './cadastro.schema';

const valido = {
  nome: 'Ana Silva',
  email: 'ana@example.com',
  codigoConvite: 'Zk3q8R1vT0wYb7NfLd2xHc5P-eJm9AaU',
  bloco: 'B',
  apartamento: '204',
  senha: 'senha-segura',
  confirmarSenha: 'senha-segura',
};

function mensagens(entrada: unknown) {
  const resultado = cadastroFormSchema.safeParse(entrada);
  return resultado.success ? {} : resultado.error.flatten().fieldErrors;
}

describe('cadastroFormSchema', () => {
  it('aceita um cadastro válido e normaliza nome e e-mail como a API', () => {
    expect(cadastroFormSchema.parse({
      ...valido, nome: ' Ana Silva ', email: ' ANA@Example.COM ', codigoConvite: ' Zk3q8R1vT0wYb7NfLd2xHc5P-eJm9AaU ', bloco: ' B ', apartamento: ' 204 ',
    })).toMatchObject({
      nome: 'Ana Silva', email: 'ana@example.com', codigoConvite: 'Zk3q8R1vT0wYb7NfLd2xHc5P-eJm9AaU', bloco: 'B', apartamento: '204',
    });
  });

  it('exige todos os campos com mensagens em português', () => {
    expect(mensagens({
      nome: ' ', email: '', codigoConvite: ' ', bloco: ' ', apartamento: '', senha: '', confirmarSenha: '',
    })).toEqual({
      nome: ['Informe seu nome.'],
      email: ['Informe seu e-mail.'],
      codigoConvite: ['Informe o código de convite.'],
      bloco: ['Informe o bloco.'],
      apartamento: ['Informe o apartamento.'],
      senha: ['A senha deve ter pelo menos 8 caracteres.'],
      confirmarSenha: ['Confirme sua senha.'],
    });
  });

  it('aceita código de convite com até 128 caracteres', () => {
    expect(cadastroFormSchema.safeParse({ ...valido, codigoConvite: 'x'.repeat(128) }).success).toBe(true);
    expect(mensagens({ ...valido, codigoConvite: 'x'.repeat(129) }).codigoConvite)
      .toEqual(['O código de convite é longo demais.']);
  });

  it('aceita bloco e apartamento digitados com até 20 caracteres', () => {
    expect(cadastroFormSchema.safeParse({ ...valido, bloco: 'Torre Norte', apartamento: '1204-A' }).success).toBe(true);
    expect(mensagens({ ...valido, bloco: 'x'.repeat(21) }).bloco).toEqual(['O bloco deve ter até 20 caracteres.']);
    expect(mensagens({ ...valido, apartamento: 'x'.repeat(21) }).apartamento)
      .toEqual(['O apartamento deve ter até 20 caracteres.']);
  });

  it('rejeita e-mail inválido', () => {
    expect(mensagens({ ...valido, email: 'ana.example.com' }).email).toEqual(['Informe um e-mail válido.']);
  });

  it('exige senha com pelo menos 8 caracteres', () => {
    expect(mensagens({ ...valido, senha: '1234567', confirmarSenha: '1234567' }).senha).toBeDefined();
    expect(cadastroFormSchema.safeParse({ ...valido, senha: '12345678', confirmarSenha: '12345678' }).success).toBe(true);
  });

  it('limita a senha a 72 bytes em UTF-8, como o bcrypt da API', () => {
    const aceita = (senha: string) => cadastroFormSchema.safeParse({ ...valido, senha, confirmarSenha: senha }).success;
    expect(aceita('a'.repeat(72))).toBe(true);
    expect(aceita('a'.repeat(73))).toBe(false);
    // "é" ocupa 2 bytes: 36 caracteres = 72 bytes, 37 = 74 bytes.
    expect(aceita('é'.repeat(36))).toBe(true);
    expect(aceita('é'.repeat(37))).toBe(false);
  });

  it('aponta a confirmação diferente no campo confirmarSenha', () => {
    expect(mensagens({ ...valido, confirmarSenha: 'outra-senha' })).toEqual({
      confirmarSenha: ['As senhas não conferem.'],
    });
  });
});

import { once } from 'node:events';
import type { Server } from 'node:http';
import bcrypt from 'bcrypt';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { User } from '../../src/features/identidade/user.model.js';
import { SESSAO_TESTE } from './config-teste.js';
import { conectarBancoDeTeste } from './mongo-test.js';

describe('POST /api/v1/auth/cadastro', () => {
  let server: Server;
  let url: string;
  let encerrarBanco: (() => Promise<void>) | undefined;

  const cadastrar = (body: unknown) => fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

  beforeAll(async () => {
    encerrarBanco = await conectarBancoDeTeste();
    await User.init();
    server = createApp('http://localhost:5173', SESSAO_TESTE).listen(0, '127.0.0.1');
    await once(server, 'listening');
    const address = server.address();
    if (!address || typeof address === 'string') {
      throw new Error('Não foi possível determinar a porta da API de teste.');
    }
    url = `http://127.0.0.1:${address.port}/api/v1/auth/cadastro`;
  });

  afterAll(async () => {
    if (server?.listening) {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
      });
    }
    await encerrarBanco?.();
  });

  it('cria uma conta SOLICITANTE, guarda o hash e não expõe a senha', async () => {
    const response = await cadastrar({
      nome: ' Ana Silva ', email: ' ANA@Example.com ', condominio: ' Residencial Aurora ', bloco: ' B ', apartamento: ' 204 ', senha: 'senha-segura',
    });

    expect(response.status).toBe(201);
    const corpo = await response.json();
    expect(Object.keys(corpo).sort()).toEqual(['apartamento', 'bloco', 'condominio', 'createdAt', 'email', 'id', 'nome', 'perfil', 'updatedAt']);
    expect(corpo).toMatchObject({
      id: expect.stringMatching(/^[0-9a-f]{24}$/),
      nome: 'Ana Silva',
      email: 'ana@example.com',
      condominio: 'Residencial Aurora',
      bloco: 'B',
      apartamento: '204',
      perfil: 'SOLICITANTE',
    });
    expect(JSON.stringify(corpo)).not.toContain('senha');

    const salvo = await User.findById(corpo.id).select('+senhaHash').orFail();
    expect(salvo.senhaHash).not.toBe('senha-segura');
    await expect(bcrypt.compare('senha-segura', salvo.senhaHash)).resolves.toBe(true);
  });

  it('retorna 409 para e-mail já cadastrado, mesmo com outra caixa', async () => {
    const response = await cadastrar({
      nome: 'Outra Ana', email: 'Ana@EXAMPLE.com', condominio: 'Outro Condomínio', bloco: 'C', apartamento: '101', senha: 'outra-senha',
    });

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ codigo: 'CONFLITO', mensagem: 'Já existe uma conta com este e-mail.' });
    expect(await User.countDocuments({ email: 'ana@example.com' })).toBe(1);
  });

  const bia = { nome: 'Bia', email: 'bia@example.com', condominio: 'Residencial Aurora', bloco: 'A', apartamento: '12', senha: 'senha-segura' };
  it.each([
    ['senha curta', { ...bia, senha: '1234567' }],
    ['senha acima de 72 bytes', { ...bia, senha: 'a'.repeat(73) }],
    ['campo ausente', { nome: 'Bia', email: 'bia@example.com', senha: 'senha-segura' }],
    ['condomínio em branco', { ...bia, condominio: '   ' }],
    ['condomínio acima de 100 caracteres', { ...bia, condominio: 'x'.repeat(101) }],
    ['bloco em branco', { ...bia, bloco: '   ' }],
    ['apartamento acima de 20 caracteres', { ...bia, apartamento: 'x'.repeat(21) }],
    ['e-mail inválido', { ...bia, email: 'bia' }],
    ['perfil enviado pelo cliente', { ...bia, perfil: 'GESTOR' }],
    ['JSON malformado', '{"nome": '],
  ])('retorna 400 para %s sem persistir', async (_caso, body) => {
    const response = await cadastrar(body);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ codigo: 'ENTRADA_INVALIDA', mensagem: 'Confira os dados enviados.' });
    expect(await User.exists({ email: 'bia@example.com' })).toBeNull();
  });
});

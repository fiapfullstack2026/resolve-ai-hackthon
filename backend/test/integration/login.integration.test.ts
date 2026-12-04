import { once } from 'node:events';
import type { Server } from 'node:http';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { User } from '../../src/features/identidade/user.model.js';
import { criarCondominioDeTeste } from './condominios.js';
import { LIMITES_TESTE, RECUPERACAO_TESTE, SESSAO_TESTE } from './config-teste.js';
import { conectarBancoDeTeste } from './mongo-test.js';

const ERRO_CREDENCIAIS = { codigo: 'NAO_AUTENTICADO', mensagem: 'Credenciais ou token inválidos.' };

describe('POST /api/v1/auth/login', () => {
  let server: Server;
  let baseUrl: string;
  let encerrarBanco: (() => Promise<void>) | undefined;
  let aurora: Awaited<ReturnType<typeof criarCondominioDeTeste>>;
  let belaVista: Awaited<ReturnType<typeof criarCondominioDeTeste>>;

  const post = (caminho: string, body: unknown) => fetch(`${baseUrl}/api/v1${caminho}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
  const login = (body: unknown) => post('/auth/login', body);

  beforeAll(async () => {
    encerrarBanco = await conectarBancoDeTeste();
    await User.init();
    aurora = await criarCondominioDeTeste('Residencial Aurora');
    belaVista = await criarCondominioDeTeste('Bela Vista');
    server = createApp('http://localhost:5173', SESSAO_TESTE, LIMITES_TESTE, RECUPERACAO_TESTE).listen(0, '127.0.0.1');
    await once(server, 'listening');
    const address = server.address();
    if (!address || typeof address === 'string') {
      throw new Error('Não foi possível determinar a porta da API de teste.');
    }
    baseUrl = `http://127.0.0.1:${address.port}`;

    // Solicitante criado pelo fluxo real da #1.
    const cadastro = await post('/auth/cadastro', {
      nome: 'Ana Silva', email: 'ana@example.com', codigoConvite: aurora.codigo, bloco: 'B', apartamento: '204', senha: 'senha-segura',
    });
    expect(cadastro.status).toBe(201);

    // Gestor provisionado como o seed faz: bcrypt, perfil GESTOR e sem unidade.
    await User.create({
      nome: 'Gabriel Gestor',
      email: 'gestor@example.com',
      senhaHash: await bcrypt.hash('senha-do-gestor', 4),
      perfil: 'GESTOR',
      condominios: [aurora.condominio._id, belaVista.condominio._id],
    });
  });

  afterAll(async () => {
    if (server?.listening) {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
      });
    }
    await encerrarBanco?.();
  });

  it('inicia a sessão do solicitante com token e usuario no formato do contrato', async () => {
    const response = await login({ email: 'ana@example.com', senha: 'senha-segura' });

    expect(response.status).toBe(200);
    const sessao = await response.json();
    const { token, usuario } = sessao;
    expect(Object.keys(sessao).sort()).toEqual(['token', 'usuario']);
    expect(Object.keys(usuario).sort())
      .toEqual(['apartamento', 'bloco', 'condominio', 'createdAt', 'email', 'id', 'nome', 'perfil', 'updatedAt']);
    expect(usuario).toMatchObject({
      id: expect.stringMatching(/^[0-9a-f]{24}$/),
      nome: 'Ana Silva',
      email: 'ana@example.com',
      condominio: { id: aurora.id, nome: 'Residencial Aurora' },
      bloco: 'B',
      apartamento: '204',
      perfil: 'SOLICITANTE',
    });
    expect(jwt.verify(token, SESSAO_TESTE.jwtSecret, { algorithms: ['HS256'] }))
      .toMatchObject({ sub: usuario.id, perfil: 'SOLICITANTE' });
  });

  it('inicia a sessão do gestor, sem unidade', async () => {
    const response = await login({ email: 'gestor@example.com', senha: 'senha-do-gestor' });

    expect(response.status).toBe(200);
    const { token, usuario } = await response.json();
    expect(Object.keys(usuario).sort()).toEqual(['condominios', 'createdAt', 'email', 'id', 'nome', 'perfil', 'updatedAt']);
    expect(usuario).toMatchObject({ email: 'gestor@example.com', perfil: 'GESTOR' });
    expect(usuario.condominios).toEqual([
      { id: aurora.id, nome: 'Residencial Aurora' },
      { id: belaVista.id, nome: 'Bela Vista' },
    ]);
    expect(jwt.verify(token, SESSAO_TESTE.jwtSecret, { algorithms: ['HS256'] }))
      .toMatchObject({ sub: usuario.id, perfil: 'GESTOR' });
  });

  it('não expõe senha nem hash na resposta', async () => {
    const response = await login({ email: 'ana@example.com', senha: 'senha-segura' });

    const texto = await response.text();
    expect(texto).not.toMatch(/senha/i);
    expect(texto).not.toContain('$2');
  });

  it('normaliza o e-mail informado', async () => {
    const response = await login({ email: ' ANA@Example.COM ', senha: 'senha-segura' });

    expect(response.status).toBe(200);
    expect((await response.json()).usuario.email).toBe('ana@example.com');
  });

  it('dá a mesma resposta 401 para senha incorreta e e-mail inexistente', async () => {
    const incorreta = await login({ email: 'ana@example.com', senha: 'senha-errada-123' });
    const inexistente = await login({ email: 'ninguem@example.com', senha: 'senha-segura' });

    expect(incorreta.status).toBe(401);
    expect(inexistente.status).toBe(401);
    expect(await incorreta.json()).toEqual(ERRO_CREDENCIAIS);
    expect(await inexistente.json()).toEqual(ERRO_CREDENCIAIS);
  });

  it('não aceita a senha de um perfil em outra conta', async () => {
    const response = await login({ email: 'gestor@example.com', senha: 'senha-segura' });

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual(ERRO_CREDENCIAIS);
  });

  it.each([
    ['e-mail ausente', { senha: 'senha-segura' }],
    ['senha ausente', { email: 'ana@example.com' }],
    ['e-mail inválido', { email: 'ana', senha: 'senha-segura' }],
    ['senha curta', { email: 'ana@example.com', senha: '1234567' }],
    ['campo extra', { email: 'ana@example.com', senha: 'senha-segura', perfil: 'GESTOR' }],
    ['corpo vazio', {}],
    ['JSON malformado', '{"email": '],
  ])('retorna 400 para %s', async (_caso, body) => {
    const response = await login(body);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ codigo: 'ENTRADA_INVALIDA', mensagem: 'Confira os dados enviados.' });
  });
});

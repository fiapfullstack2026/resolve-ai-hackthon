import { once } from 'node:events';
import type { Server } from 'node:http';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { emitirToken } from '../../src/features/identidade/token.js';
import { User } from '../../src/features/identidade/user.model.js';
import { criarCondominioDeTeste } from './condominios.js';
import { LIMITES_TESTE, RECUPERACAO_TESTE, SESSAO_TESTE } from './config-teste.js';
import { conectarBancoDeTeste } from './mongo-test.js';

const NAO_AUTENTICADO = { codigo: 'NAO_AUTENTICADO', mensagem: 'Credenciais ou token inválidos.' };
const ACESSO_NEGADO = { codigo: 'ACESSO_NEGADO', mensagem: 'Seu perfil não permite esta operação.' };
const ID_INEXISTENTE = '66ba0148295f73a3bbc12399';

describe('sessão: GET /auth/me e rotas protegidas', () => {
  let server: Server;
  let baseUrl: string;
  let encerrarBanco: (() => Promise<void>) | undefined;
  let aurora: Awaited<ReturnType<typeof criarCondominioDeTeste>>;
  let belaVista: Awaited<ReturnType<typeof criarCondominioDeTeste>>;
  let tokenSolicitante: string;
  let tokenGestor: string;

  const get = (caminho: string, token?: string) => fetch(`${baseUrl}/api/v1${caminho}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  const post = (caminho: string, body: unknown) => fetch(`${baseUrl}/api/v1${caminho}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  beforeAll(async () => {
    encerrarBanco = await conectarBancoDeTeste();
    await User.init();
    aurora = await criarCondominioDeTeste('Residencial Aurora');
    belaVista = await criarCondominioDeTeste('Bela Vista');
    server = createApp('http://localhost:5173', SESSAO_TESTE, LIMITES_TESTE, RECUPERACAO_TESTE).listen(0, '127.0.0.1');
    await once(server, 'listening');
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Não foi possível determinar a porta da API de teste.');
    baseUrl = `http://127.0.0.1:${address.port}`;

    await post('/auth/cadastro', {
      nome: 'Ana Silva', email: 'ana@example.com', codigoConvite: aurora.codigo, bloco: 'B', apartamento: '204', senha: 'senha-segura',
    });
    await User.create({ nome: 'Gabriel Gestor', email: 'gestor@example.com', senhaHash: await bcrypt.hash('senha-do-gestor', 4), perfil: 'GESTOR', condominios: [aurora.condominio._id, belaVista.condominio._id] });

    // Tokens emitidos pelo login real (#2).
    const entrar = async (email: string, senha: string) => ((await (await post('/auth/login', { email, senha })).json()) as { token: string }).token;
    tokenSolicitante = await entrar('ana@example.com', 'senha-segura');
    tokenGestor = await entrar('gestor@example.com', 'senha-do-gestor');
  });

  afterAll(async () => {
    if (server?.listening) {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
      });
    }
    await encerrarBanco?.();
  });

  describe('GET /auth/me', () => {
    it('devolve o solicitante da sessão no formato Usuario', async () => {
      const response = await get('/auth/me', tokenSolicitante);

      expect(response.status).toBe(200);
      const usuario = await response.json();
      expect(Object.keys(usuario).sort())
        .toEqual(['apartamento', 'bloco', 'condominio', 'createdAt', 'email', 'id', 'nome', 'perfil', 'updatedAt']);
      expect(usuario).toMatchObject({ nome: 'Ana Silva', email: 'ana@example.com', perfil: 'SOLICITANTE', condominio: { id: aurora.id, nome: 'Residencial Aurora' } });
      expect(JSON.stringify(usuario)).not.toMatch(/senha/i);
    });

    it('devolve o gestor da sessão, sem unidade', async () => {
      const response = await get('/auth/me', tokenGestor);

      expect(response.status).toBe(200);
      const usuario = await response.json();
      expect(Object.keys(usuario).sort()).toEqual(['condominios', 'createdAt', 'email', 'id', 'nome', 'perfil', 'updatedAt']);
      expect(usuario).toMatchObject({ email: 'gestor@example.com', perfil: 'GESTOR' });
      expect(usuario.condominios.map((c: { nome: string }) => c.nome)).toEqual(['Residencial Aurora', 'Bela Vista']);
    });

    it('retorna 401 sem token', async () => {
      const response = await get('/auth/me');

      expect(response.status).toBe(401);
      expect(await response.json()).toEqual(NAO_AUTENTICADO);
    });

    it('retorna 401 para token inválido, em outro esquema, expirado, de outro segredo ou sem assinatura', async () => {
      const claims = { perfil: 'GESTOR' };
      const opcoes = { subject: ID_INEXISTENTE };
      const invalidos = [
        'lixo',
        jwt.sign(claims, 'outro-segredo-com-pelo-menos-32-caracteres', opcoes),
        jwt.sign(claims, SESSAO_TESTE.jwtSecret, { ...opcoes, expiresIn: -10 }),
        jwt.sign(claims, '', { ...opcoes, algorithm: 'none' }),
      ];
      for (const token of invalidos) {
        const response = await get('/auth/me', token);
        expect(response.status).toBe(401);
        expect(await response.json()).toEqual(NAO_AUTENTICADO);
      }

      const basic = await fetch(`${baseUrl}/api/v1/auth/me`, { headers: { Authorization: `Basic ${tokenGestor}` } });
      expect(basic.status).toBe(401);
    });

    it('retorna 401 quando o usuário do token não existe mais', async () => {
      const token = emitirToken({ id: ID_INEXISTENTE, perfil: 'GESTOR' }, SESSAO_TESTE);

      const response = await get('/auth/me', token);

      expect(response.status).toBe(401);
      expect(await response.json()).toEqual(NAO_AUTENTICADO);
    });

    it('vale o perfil do banco, não o da claim do token', async () => {
      const { id } = (await (await get('/auth/me', tokenSolicitante)).json()) as { id: string };
      const adulterado = emitirToken({ id, perfil: 'GESTOR' }, SESSAO_TESTE);

      expect((await (await get('/auth/me', adulterado)).json()).perfil).toBe('SOLICITANTE');
      expect((await get('/gestao/dashboard', adulterado)).status).toBe(403);
    });
  });

  describe('rotas protegidas por perfil', () => {
    it.each(['/gestao/dashboard', '/gestao/ocorrencias', '/ocorrencias/minhas', '/ocorrencias/66ba0148295f73a3bbc12301'])(
      'retorna 401 em GET %s sem token',
      async (caminho) => {
        const response = await get(caminho);

        expect(response.status).toBe(401);
        expect(await response.json()).toEqual(NAO_AUTENTICADO);
      },
    );

    it.each(['/gestao/dashboard', '/gestao/ocorrencias'])('retorna 403 para o solicitante em GET %s', async (caminho) => {
      const response = await get(caminho, tokenSolicitante);

      expect(response.status).toBe(403);
      expect(await response.json()).toEqual(ACESSO_NEGADO);
    });

    it('retorna 403 para o gestor em rota exclusiva do solicitante', async () => {
      const response = await get('/ocorrencias/minhas', tokenGestor);

      expect(response.status).toBe(403);
      expect(await response.json()).toEqual(ACESSO_NEGADO);
    });

    it('deixa o perfil permitido chegar ao handler', async () => {
      // Rotas ainda reservadas no contrato respondem 501.
      expect((await get('/gestao/dashboard', tokenGestor)).status).toBe(501);
      expect((await get('/ocorrencias/66ba0148295f73a3bbc12301/historico', tokenSolicitante)).status).toBe(501);
      // Rotas implementadas: lista própria e detalhe de id inexistente (404, e não 403) para ambos os perfis.
      expect((await get('/ocorrencias/minhas', tokenSolicitante)).status).toBe(200);
      expect((await get('/ocorrencias/66ba0148295f73a3bbc12301', tokenGestor)).status).toBe(404);
      expect((await get('/ocorrencias/66ba0148295f73a3bbc12301', tokenSolicitante)).status).toBe(404);
    });

    it('autentica antes de qualquer outra regra: token inválido dá 401, não 403', async () => {
      expect((await get('/gestao/dashboard', 'lixo')).status).toBe(401);
    });
  });
});

import { once } from 'node:events';
import type { Server } from 'node:http';
import bcrypt from 'bcrypt';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { hashTokenDeRedefinicao } from '../../src/features/identidade/redefinicao-senha.js';
import { RedefinicaoSenha } from '../../src/features/identidade/redefinicao-senha.model.js';
import type { ConfigLimites } from '../../src/features/identidade/limites.js';
import { User } from '../../src/features/identidade/user.model.js';
import { criarCondominioDeTeste } from './condominios.js';
import { criarEmailsDeTeste, LIMITES_TESTE, SESSAO_TESTE } from './config-teste.js';
import { conectarBancoDeTeste } from './mongo-test.js';

const SENHA_ANTIGA = 'senha-antiga-123';
const SENHA_NOVA = 'senha-nova-456';
const ERRO_ENTRADA = { codigo: 'ENTRADA_INVALIDA', mensagem: 'Confira os dados enviados.' };

describe('recuperação de senha', () => {
  const servidores: Server[] = [];
  let encerrarBanco: (() => Promise<void>) | undefined;
  let aurora: Awaited<ReturnType<typeof criarCondominioDeTeste>>;
  let belaVista: Awaited<ReturnType<typeof criarCondominioDeTeste>>;

  async function subirApi(limites: Partial<ConfigLimites> = {}) {
    const emails = criarEmailsDeTeste();
    const server = createApp('http://localhost:5173', SESSAO_TESTE, { ...LIMITES_TESTE, ...limites }, emails.config).listen(0, '127.0.0.1');
    servidores.push(server);
    await once(server, 'listening');
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Não foi possível determinar a porta da API de teste.');
    const base = `http://127.0.0.1:${address.port}/api/v1`;
    const post = (caminho: string, body: unknown) => fetch(`${base}${caminho}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    });
    return {
      ...emails,
      esqueci: (email: string) => post('/auth/esqueci-senha', { email }),
      redefinir: (token: string, senha: string) => post('/auth/redefinir-senha', { token, senha }),
      login: (email: string, senha: string) => post('/auth/login', { email, senha }),
      me: (token: string) => fetch(`${base}/auth/me`, { headers: { Authorization: `Bearer ${token}` } }),
      post,
    };
  }

  /** Pede o link e devolve o token do e-mail mais recente enviado ao endereço. */
  async function pedirToken(api: Awaited<ReturnType<typeof subirApi>>, email: string, jaEnviados = 0) {
    expect((await api.esqueci(email)).status).toBe(202);
    for (let i = 0; i < 100; i += 1) {
      const doEmail = api.enviados.filter((m) => m.para === email);
      if (doEmail.length > jaEnviados) return api.tokenDo(doEmail[doEmail.length - 1]);
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    throw new Error(`E-mail de redefinição não chegou para ${email}.`);
  }

  beforeAll(async () => {
    encerrarBanco = await conectarBancoDeTeste();
    await User.init();
    await RedefinicaoSenha.init();
    aurora = await criarCondominioDeTeste('Residencial Aurora');
    belaVista = await criarCondominioDeTeste('Bela Vista');
  });

  beforeEach(async () => {
    await User.deleteMany({});
    await RedefinicaoSenha.deleteMany({});
    const senhaHash = await bcrypt.hash(SENHA_ANTIGA, 4);
    await User.create({
      nome: 'Ana Silva', email: 'ana@example.com', senhaHash, perfil: 'SOLICITANTE',
      condominioId: aurora.condominio._id, bloco: 'B', apartamento: '204',
    });
    await User.create({
      nome: 'Gabriel Gestor', email: 'gestor@example.com', senhaHash, perfil: 'GESTOR',
      condominios: [aurora.condominio._id, belaVista.condominio._id],
    });
  });

  afterAll(async () => {
    await Promise.all(servidores.map((server) => new Promise<void>((resolve) => {
      if (!server.listening) return resolve();
      server.close(() => resolve());
    })));
    await encerrarBanco?.();
  });

  describe('POST /auth/esqueci-senha', () => {
    it('responde 202 igual para e-mail cadastrado e não cadastrado, e só envia e-mail para quem existe', async () => {
      const api = await subirApi();

      const existente = await api.esqueci('ana@example.com');
      const inexistente = await api.esqueci('ninguem@example.com');

      expect(existente.status).toBe(202);
      expect(inexistente.status).toBe(202);
      expect(await existente.text()).toBe(await inexistente.text());
      expect(Object.fromEntries(existente.headers)).toMatchObject({ 'content-length': inexistente.headers.get('content-length') });
      const email = await api.aguardarEmail('ana@example.com');
      expect(email).toBeDefined();
      await new Promise((resolve) => setTimeout(resolve, 150));
      expect(api.enviados.map((m) => m.para)).toEqual(['ana@example.com']);
    });

    it('envia o link com o token no fragmento, a base configurada e a validade', async () => {
      const api = await subirApi();
      await api.esqueci(' ANA@Example.com ');

      const email = await api.aguardarEmail('ana@example.com');

      expect(email?.assunto).toBe('Redefinir sua senha no Resolve Aí');
      expect(email?.texto).toContain('Olá, Ana Silva.');
      expect(email?.texto).toMatch(/http:\/\/localhost:5173\/redefinir-senha#token=[\w-]{43}/);
      expect(email?.texto).toContain('30 minutos');
    });

    it('guarda só o hash do token, com expiração, e mantém o índice TTL', async () => {
      const api = await subirApi();
      const token = await pedirToken(api, 'ana@example.com');

      const documentos = await RedefinicaoSenha.find().lean();

      expect(documentos).toHaveLength(1);
      expect(documentos[0].tokenHash).toBe(hashTokenDeRedefinicao(token));
      expect(JSON.stringify(documentos)).not.toContain(token);
      const minutos = (documentos[0].expiraEm.getTime() - Date.now()) / 60_000;
      expect(minutos).toBeGreaterThan(29);
      expect(minutos).toBeLessThanOrEqual(30);
      const indices = await RedefinicaoSenha.collection.indexes();
      expect(indices.find((indice) => indice.key.expiraEm === 1)).toMatchObject({ expireAfterSeconds: 0 });
    });

    it('um novo pedido invalida o link anterior', async () => {
      const api = await subirApi();
      const primeiro = await pedirToken(api, 'ana@example.com');
      const segundo = await pedirToken(api, 'ana@example.com', 1);

      expect(segundo).not.toBe(primeiro);
      expect(await RedefinicaoSenha.countDocuments()).toBe(1);
      expect((await api.redefinir(primeiro, SENHA_NOVA)).status).toBe(400);
      expect((await api.redefinir(segundo, SENHA_NOVA)).status).toBe(204);
    });

    it.each([
      ['e-mail ausente', {}],
      ['e-mail inválido', { email: 'ana' }],
      ['campo extra', { email: 'ana@example.com', perfil: 'GESTOR' }],
      ['JSON malformado', '{"email": '],
    ])('retorna 400 para %s, sem enviar e-mail', async (_caso, body) => {
      const api = await subirApi();

      const response = await api.post('/auth/esqueci-senha', body);

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual(ERRO_ENTRADA);
      expect(api.enviados).toHaveLength(0);
    });

    it('limita os pedidos por e-mail, existente ou não, com a mesma resposta 429', async () => {
      const api = await subirApi({ recuperacaoPorEmail: { max: 2, janelaMs: 60_000 } });
      for (const email of ['ana@example.com', 'ninguem@example.com']) {
        expect((await api.esqueci(email)).status).toBe(202);
        expect((await api.esqueci(email)).status).toBe(202);
      }

      const existente = await api.esqueci('ana@example.com');
      const inexistente = await api.esqueci('ninguem@example.com');

      expect(existente.status).toBe(429);
      expect(inexistente.status).toBe(429);
      expect(await existente.json()).toEqual(await inexistente.json());
      expect(Number(existente.headers.get('retry-after'))).toBeGreaterThan(0);
    });

    it('limita os pedidos por IP', async () => {
      const api = await subirApi({ recuperacaoPorIp: { max: 2, janelaMs: 60_000 } });
      await api.esqueci('a@example.com');
      await api.esqueci('b@example.com');

      expect((await api.esqueci('c@example.com')).status).toBe(429);
    });
  });

  describe('POST /auth/redefinir-senha', () => {
    it('troca a senha: a nova funciona, a antiga não, e o restante da conta fica igual', async () => {
      const api = await subirApi();
      const token = await pedirToken(api, 'ana@example.com');
      const antes = await User.findOne({ email: 'ana@example.com' }).lean();

      const response = await api.redefinir(token, SENHA_NOVA);

      expect(response.status).toBe(204);
      expect(await response.text()).toBe('');
      expect((await api.login('ana@example.com', SENHA_NOVA)).status).toBe(200);
      expect((await api.login('ana@example.com', SENHA_ANTIGA)).status).toBe(401);
      const depois = await User.findOne({ email: 'ana@example.com' }).select('+senhaHash').lean();
      expect(depois?.senhaHash).toMatch(/^\$2[aby]\$12\$/);
      expect(depois?.senhaAlteradaEm).toBeInstanceOf(Date);
      expect(depois).toMatchObject({
        nome: antes?.nome, email: antes?.email, perfil: 'SOLICITANTE', bloco: 'B', apartamento: '204',
      });
      expect(String(depois?.condominioId)).toBe(String(aurora.condominio._id));
    });

    it('vale para o gestor e preserva os condomínios vinculados', async () => {
      const api = await subirApi();
      const token = await pedirToken(api, 'gestor@example.com');

      expect((await api.redefinir(token, SENHA_NOVA)).status).toBe(204);

      const login = await api.login('gestor@example.com', SENHA_NOVA);
      expect(login.status).toBe(200);
      const { usuario } = await login.json();
      expect(usuario.perfil).toBe('GESTOR');
      expect(usuario.condominios.map((c: { id: string }) => c.id)).toEqual([aurora.id, belaVista.id]);
    });

    it('o link só vale uma vez', async () => {
      const api = await subirApi();
      const token = await pedirToken(api, 'ana@example.com');
      expect((await api.redefinir(token, SENHA_NOVA)).status).toBe(204);

      const segunda = await api.redefinir(token, 'outra-senha-789');

      expect(segunda.status).toBe(400);
      expect(await segunda.json()).toEqual(ERRO_ENTRADA);
      expect((await api.login('ana@example.com', SENHA_NOVA)).status).toBe(200);
    });

    it('com o mesmo token em duas requisições simultâneas, só uma troca a senha', async () => {
      const api = await subirApi();
      const token = await pedirToken(api, 'ana@example.com');

      const respostas = await Promise.all([api.redefinir(token, 'senha-a-111111'), api.redefinir(token, 'senha-b-222222')]);

      expect(respostas.map((r) => r.status).sort()).toEqual([204, 400]);
    });

    it('recusa token expirado, mesmo que o MongoDB ainda não tenha apagado o documento', async () => {
      const api = await subirApi();
      const usuario = await User.findOne({ email: 'ana@example.com' }).orFail();
      await RedefinicaoSenha.create({
        usuarioId: usuario._id, tokenHash: hashTokenDeRedefinicao('token-vencido'), expiraEm: new Date(Date.now() - 1_000),
      });

      const response = await api.redefinir('token-vencido', SENHA_NOVA);

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual(ERRO_ENTRADA);
      expect((await api.login('ana@example.com', SENHA_ANTIGA)).status).toBe(200);
    });

    it('recusa token inventado com o mesmo 400 genérico', async () => {
      const api = await subirApi();

      const response = await api.redefinir('x'.repeat(43), SENHA_NOVA);

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual(ERRO_ENTRADA);
    });

    it('não troca a senha de outra conta com o token de uma conta', async () => {
      const api = await subirApi();
      const token = await pedirToken(api, 'ana@example.com');

      await api.redefinir(token, SENHA_NOVA);

      expect((await api.login('gestor@example.com', SENHA_ANTIGA)).status).toBe(200);
    });

    it('apaga os outros links pendentes ao trocar a senha', async () => {
      const api = await subirApi();
      const token = await pedirToken(api, 'ana@example.com');
      const usuario = await User.findOne({ email: 'ana@example.com' }).orFail();
      await RedefinicaoSenha.create({ usuarioId: usuario._id, tokenHash: 'outro-hash', expiraEm: new Date(Date.now() + 60_000) });

      await api.redefinir(token, SENHA_NOVA);

      expect(await RedefinicaoSenha.countDocuments({ usuarioId: usuario._id })).toBe(0);
    });

    it.each([
      ['token ausente', { senha: SENHA_NOVA }],
      ['token vazio', { token: '', senha: SENHA_NOVA }],
      ['senha ausente', { token: 'abc' }],
      ['senha curta', { token: 'abc', senha: '1234567' }],
      ['senha acima de 72 bytes', { token: 'abc', senha: 'é'.repeat(37) }],
      ['campo extra', { token: 'abc', senha: SENHA_NOVA, email: 'ana@example.com' }],
      ['JSON malformado', '{"token": '],
    ])('retorna 400 para %s', async (_caso, body) => {
      const api = await subirApi();

      const response = await api.post('/auth/redefinir-senha', body);

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual(ERRO_ENTRADA);
    });

    it('senha inválida não consome o link', async () => {
      const api = await subirApi();
      const token = await pedirToken(api, 'ana@example.com');

      expect((await api.redefinir(token, '123')).status).toBe(400);

      expect((await api.redefinir(token, SENHA_NOVA)).status).toBe(204);
    });

    it('limita as tentativas por IP', async () => {
      const api = await subirApi({ redefinicaoPorIp: { max: 2, janelaMs: 60_000 } });
      await api.redefinir('a'.repeat(43), SENHA_NOVA);
      await api.redefinir('b'.repeat(43), SENHA_NOVA);

      const bloqueada = await api.redefinir('c'.repeat(43), SENHA_NOVA);

      expect(bloqueada.status).toBe(429);
      expect(await bloqueada.json()).toEqual({ codigo: 'LIMITE_EXCEDIDO', mensagem: 'Muitas tentativas. Aguarde um pouco e tente novamente.' });
    });
  });

  describe('sessões anteriores à troca', () => {
    it('o token emitido antes da troca deixa de valer, e um login logo depois vale', async () => {
      const api = await subirApi();
      const { token: antigo } = await (await api.login('ana@example.com', SENHA_ANTIGA)).json();
      expect((await api.me(antigo)).status).toBe(200);
      // O iat tem precisão de segundos: espera o relógio virar para o token antigo ser anterior à troca.
      await new Promise((resolve) => setTimeout(resolve, 1_100));
      const token = await pedirToken(api, 'ana@example.com');

      expect((await api.redefinir(token, SENHA_NOVA)).status).toBe(204);

      const revogada = await api.me(antigo);
      expect(revogada.status).toBe(401);
      expect(await revogada.json()).toEqual({ codigo: 'NAO_AUTENTICADO', mensagem: 'Credenciais ou token inválidos.' });
      const { token: novo } = await (await api.login('ana@example.com', SENHA_NOVA)).json();
      expect((await api.me(novo)).status).toBe(200);
    });

    it('não expõe a data da troca na resposta do usuário', async () => {
      const api = await subirApi();
      const token = await pedirToken(api, 'ana@example.com');
      await api.redefinir(token, SENHA_NOVA);

      const texto = await (await api.login('ana@example.com', SENHA_NOVA)).text();

      expect(texto).not.toMatch(/senhaAlteradaEm/);
    });
  });
});

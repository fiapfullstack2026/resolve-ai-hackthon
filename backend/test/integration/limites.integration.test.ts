import { once } from 'node:events';
import type { Server } from 'node:http';
import bcrypt from 'bcrypt';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp, type OpcoesApp } from '../../src/app.js';
import type { ConfigLimites } from '../../src/features/identidade/limites.js';
import { User } from '../../src/features/identidade/user.model.js';
import { criarCondominioDeTeste } from './condominios.js';
import { LIMITES_TESTE, RECUPERACAO_TESTE, SESSAO_TESTE } from './config-teste.js';
import { conectarBancoDeTeste } from './mongo-test.js';

const JANELA = 60_000;
const ERRO_LIMITE = { codigo: 'LIMITE_EXCEDIDO', mensagem: 'Muitas tentativas. Aguarde um pouco e tente novamente.' };

describe('limite de tentativas de login e cadastro', () => {
  const servidores: Server[] = [];
  let encerrarBanco: (() => Promise<void>) | undefined;
  let aurora: Awaited<ReturnType<typeof criarCondominioDeTeste>>;

  async function subirApi(limites: Partial<ConfigLimites>, opcoes?: OpcoesApp) {
    const server = createApp('http://localhost:5173', SESSAO_TESTE, { ...LIMITES_TESTE, ...limites }, RECUPERACAO_TESTE, opcoes).listen(0, '127.0.0.1');
    servidores.push(server);
    await once(server, 'listening');
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Não foi possível determinar a porta da API de teste.');
    const base = `http://127.0.0.1:${address.port}/api/v1`;
    const post = (caminho: string, body: unknown, cabecalhos: Record<string, string> = {}) => fetch(`${base}${caminho}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...cabecalhos },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    });
    return {
      login: (email: string, senha: string, cabecalhos?: Record<string, string>) => post('/auth/login', { email, senha }, cabecalhos),
      cadastrar: (dados: Record<string, unknown>) => post('/auth/cadastro', dados),
      post,
      base,
    };
  }

  const dadosCadastro = (email: string, codigoConvite: string) => ({
    nome: 'Pessoa Teste', email, codigoConvite, bloco: 'A', apartamento: '1', senha: 'senha-segura',
  });

  beforeAll(async () => {
    encerrarBanco = await conectarBancoDeTeste();
    await User.init();
    aurora = await criarCondominioDeTeste('Residencial Aurora');
    await User.create({
      nome: 'Ana Silva', email: 'ana@example.com', senhaHash: await bcrypt.hash('senha-segura', 4),
      perfil: 'SOLICITANTE', condominioId: aurora.condominio._id, bloco: 'B', apartamento: '204',
    });
  });

  afterAll(async () => {
    await Promise.all(servidores.map((server) => new Promise<void>((resolve) => {
      if (!server.listening) return resolve();
      server.close(() => resolve());
    })));
    await encerrarBanco?.();
  });

  describe('login', () => {
    it('bloqueia o e-mail com 429 e Retry-After depois das falhas permitidas, mesmo com a senha certa', async () => {
      const api = await subirApi({ loginPorEmail: { max: 3, janelaMs: JANELA } });
      for (let i = 0; i < 3; i += 1) expect((await api.login('ana@example.com', 'senha-errada-123')).status).toBe(401);

      const bloqueada = await api.login('ana@example.com', 'senha-segura');

      expect(bloqueada.status).toBe(429);
      expect(await bloqueada.json()).toEqual(ERRO_LIMITE);
      const espera = Number(bloqueada.headers.get('retry-after'));
      expect(espera).toBeGreaterThan(0);
      expect(espera).toBeLessThanOrEqual(JANELA / 1000);
    });

    it('dá a mesma resposta de bloqueio para e-mail cadastrado e não cadastrado', async () => {
      const api = await subirApi({ loginPorEmail: { max: 2, janelaMs: JANELA } });
      for (const email of ['ana@example.com', 'ninguem@example.com']) {
        for (let i = 0; i < 2; i += 1) expect((await api.login(email, 'senha-errada-123')).status).toBe(401);
      }

      const existente = await api.login('ana@example.com', 'senha-errada-123');
      const inexistente = await api.login('ninguem@example.com', 'senha-errada-123');

      expect(existente.status).toBe(429);
      expect(inexistente.status).toBe(429);
      expect(await existente.json()).toEqual(await inexistente.json());
      expect(Math.abs(Number(existente.headers.get('retry-after')) - Number(inexistente.headers.get('retry-after')))).toBeLessThanOrEqual(1);
    });

    it('normaliza o e-mail na contagem', async () => {
      const api = await subirApi({ loginPorEmail: { max: 2, janelaMs: JANELA } });
      await api.login('ana@example.com', 'senha-errada-123');
      await api.login(' ANA@Example.COM ', 'senha-errada-123');

      expect((await api.login('ana@example.com', 'senha-segura')).status).toBe(429);
    });

    it('login correto antes do limite funciona e zera a contagem do e-mail', async () => {
      const api = await subirApi({ loginPorEmail: { max: 3, janelaMs: JANELA } });
      await api.login('ana@example.com', 'senha-errada-123');
      await api.login('ana@example.com', 'senha-errada-123');

      expect((await api.login('ana@example.com', 'senha-segura')).status).toBe(200);

      // Com a contagem zerada, mais duas falhas ainda não bloqueiam.
      expect((await api.login('ana@example.com', 'senha-errada-123')).status).toBe(401);
      expect((await api.login('ana@example.com', 'senha-errada-123')).status).toBe(401);
      expect((await api.login('ana@example.com', 'senha-segura')).status).toBe(200);
    });

    it('bloqueia o IP que tenta vários e-mails diferentes', async () => {
      const api = await subirApi({ loginPorIp: { max: 3, janelaMs: JANELA } });
      for (let i = 0; i < 3; i += 1) expect((await api.login(`alvo${i}@example.com`, 'senha-errada-123')).status).toBe(401);

      const bloqueada = await api.login('outro@example.com', 'senha-errada-123');

      expect(bloqueada.status).toBe(429);
      expect(await bloqueada.json()).toEqual(ERRO_LIMITE);
    });

    it('login correto não gasta a cota do IP', async () => {
      const api = await subirApi({ loginPorIp: { max: 2, janelaMs: JANELA } });
      for (let i = 0; i < 5; i += 1) expect((await api.login('ana@example.com', 'senha-segura')).status).toBe(200);
    });

    it('não conta entrada inválida nem JSON malformado', async () => {
      const api = await subirApi({ loginPorEmail: { max: 1, janelaMs: JANELA }, loginPorIp: { max: 1, janelaMs: JANELA } });
      expect((await api.post('/auth/login', { email: 'ana' })).status).toBe(400);
      expect((await api.post('/auth/login', '{"email": ')).status).toBe(400);

      expect((await api.login('ana@example.com', 'senha-segura')).status).toBe(200);
    });

    it('libera de novo quando a janela termina', async () => {
      const api = await subirApi({ loginPorEmail: { max: 1, janelaMs: 1_000 } });
      expect((await api.login('ana@example.com', 'senha-errada-123')).status).toBe(401);
      expect((await api.login('ana@example.com', 'senha-segura')).status).toBe(429);

      await new Promise((resolve) => setTimeout(resolve, 1_100));

      expect((await api.login('ana@example.com', 'senha-segura')).status).toBe(200);
    });

    it('conta tentativas simultâneas antes do bcrypt, sem deixar uma rajada passar do limite', async () => {
      const api = await subirApi({ loginPorEmail: { max: 3, janelaMs: JANELA } });

      const respostas = await Promise.all(
        Array.from({ length: 10 }, () => api.login('ana@example.com', 'senha-errada-123')),
      );

      const status = respostas.map((resposta) => resposta.status);
      expect(status.filter((codigo) => codigo === 401)).toHaveLength(3);
      expect(status.filter((codigo) => codigo === 429)).toHaveLength(7);
    });
  });

  describe('cadastro', () => {
    it('bloqueia o IP depois dos convites inválidos permitidos, mesmo com um convite válido', async () => {
      const api = await subirApi({ conviteInvalidoPorIp: { max: 2, janelaMs: JANELA } });
      for (let i = 0; i < 2; i += 1) {
        const resposta = await api.cadastrar(dadosCadastro(`tentativa${i}@example.com`, 'convite-invalido'));
        expect(resposta.status).toBe(400);
      }

      const bloqueada = await api.cadastrar(dadosCadastro('nova@example.com', aurora.codigo));

      expect(bloqueada.status).toBe(429);
      expect(await bloqueada.json()).toEqual(ERRO_LIMITE);
      expect(Number(bloqueada.headers.get('retry-after'))).toBeGreaterThan(0);
      expect(await User.exists({ email: 'nova@example.com' })).toBeNull();
    });

    it('cadastros com convite válido não gastam a cota de convites inválidos', async () => {
      const api = await subirApi({ conviteInvalidoPorIp: { max: 1, janelaMs: JANELA } });

      expect((await api.cadastrar(dadosCadastro('valido1@example.com', aurora.codigo))).status).toBe(201);
      expect((await api.cadastrar(dadosCadastro('valido2@example.com', aurora.codigo))).status).toBe(201);
      // E-mail repetido é 409 e também não conta como convite inválido.
      expect((await api.cadastrar(dadosCadastro('valido2@example.com', aurora.codigo))).status).toBe(409);
      expect((await api.cadastrar(dadosCadastro('ruim@example.com', 'convite-invalido'))).status).toBe(400);
    });

    it('limita os cadastros por IP, com qualquer resultado', async () => {
      const api = await subirApi({ cadastroPorIp: { max: 2, janelaMs: JANELA } });
      expect((await api.cadastrar(dadosCadastro('lote1@example.com', aurora.codigo))).status).toBe(201);
      expect((await api.cadastrar(dadosCadastro('lote2@example.com', aurora.codigo))).status).toBe(201);

      const bloqueada = await api.cadastrar(dadosCadastro('lote3@example.com', aurora.codigo));

      expect(bloqueada.status).toBe(429);
      expect(await User.exists({ email: 'lote3@example.com' })).toBeNull();
    });

    it('não conta entrada inválida', async () => {
      const api = await subirApi({ cadastroPorIp: { max: 1, janelaMs: JANELA } });
      expect((await api.post('/auth/cadastro', { nome: 'Sem campos' })).status).toBe(400);

      expect((await api.cadastrar(dadosCadastro('apos-invalida@example.com', aurora.codigo))).status).toBe(201);
    });
  });

  describe('IP do cliente', () => {
    it('ignora X-Forwarded-For quando não há proxy confiável, para que o IP não seja forjado', async () => {
      const api = await subirApi({ loginPorIp: { max: 2, janelaMs: JANELA } });
      await api.login('a@example.com', 'senha-errada-123', { 'X-Forwarded-For': '203.0.113.1' });
      await api.login('b@example.com', 'senha-errada-123', { 'X-Forwarded-For': '203.0.113.2' });

      const resposta = await api.login('c@example.com', 'senha-errada-123', { 'X-Forwarded-For': '203.0.113.3' });

      expect(resposta.status).toBe(429);
    });

    it('usa o IP informado pelo proxy confiável e separa clientes diferentes', async () => {
      const api = await subirApi({ loginPorIp: { max: 1, janelaMs: JANELA } }, { trustProxy: 1 });
      expect((await api.login('a@example.com', 'senha-errada-123', { 'X-Forwarded-For': '203.0.113.1' })).status).toBe(401);

      expect((await api.login('a@example.com', 'senha-errada-123', { 'X-Forwarded-For': '203.0.113.1' })).status).toBe(429);
      expect((await api.login('b@example.com', 'senha-errada-123', { 'X-Forwarded-For': '203.0.113.2' })).status).toBe(401);
    });
  });

  it('expõe Retry-After ao frontend por CORS', async () => {
    const api = await subirApi({ loginPorEmail: { max: 1, janelaMs: JANELA } });
    await api.login('ana@example.com', 'senha-errada-123');

    const resposta = await api.login('ana@example.com', 'senha-errada-123', { Origin: 'http://localhost:5173' });

    expect(resposta.status).toBe(429);
    expect(resposta.headers.get('access-control-expose-headers')).toMatch(/retry-after/i);
  });

  it('não limita rotas autenticadas nem de saúde', async () => {
    const api = await subirApi({
      loginPorEmail: { max: 1, janelaMs: JANELA },
      loginPorIp: { max: 1, janelaMs: JANELA },
    });
    const sessao = await (await api.login('ana@example.com', 'senha-segura')).json();

    for (let i = 0; i < 5; i += 1) {
      const me = await fetch(`${api.base}/auth/me`, { headers: { Authorization: `Bearer ${sessao.token}` } });
      expect(me.status).toBe(200);
    }
  });
});

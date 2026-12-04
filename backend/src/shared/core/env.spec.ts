import { afterEach, describe, expect, it, vi } from 'vitest';
import { corsOriginSchema, limitesDoEnv, loadEnv, trustProxySchema } from './env.js';

describe('corsOriginSchema', () => {
  it('aceita uma única origem', () => {
    expect(corsOriginSchema.parse('http://localhost:5173')).toEqual(['http://localhost:5173']);
  });

  it('separa várias origens por vírgula e ignora espaços e itens vazios', () => {
    expect(corsOriginSchema.parse(' http://localhost:5173 , http://127.0.0.1:5173,'))
      .toEqual(['http://localhost:5173', 'http://127.0.0.1:5173']);
  });

  it('rejeita lista vazia e origem inválida', () => {
    expect(corsOriginSchema.safeParse(' , ').success).toBe(false);
    expect(corsOriginSchema.safeParse('http://localhost:5173,localhost').success).toBe(false);
  });
});

describe('loadEnv', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('libera localhost e 127.0.0.1 no CORS quando CORS_ORIGIN não é definido', () => {
    vi.stubEnv('MONGODB_URI', 'mongodb://127.0.0.1:27017/teste');
    vi.stubEnv('JWT_SECRET', 'x'.repeat(32));
    vi.stubEnv('CORS_ORIGIN', undefined);

    expect(loadEnv().CORS_ORIGIN).toEqual(['http://localhost:5173', 'http://127.0.0.1:5173']);
  });
});

describe('trustProxySchema', () => {
  it('aceita false e um número de proxies', () => {
    expect(trustProxySchema.parse('false')).toBe(false);
    expect(trustProxySchema.parse('1')).toBe(1);
    expect(trustProxySchema.parse(' 2 ')).toBe(2);
  });

  it.each(['true', '0', '-1', 'loopback', '1.5', '100', ''])('rejeita "%s"', (valor) => {
    expect(trustProxySchema.safeParse(valor).success).toBe(false);
  });
});

describe('limites de tentativas no env', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  function definirBase() {
    vi.stubEnv('MONGODB_URI', 'mongodb://127.0.0.1:27017/teste');
    vi.stubEnv('JWT_SECRET', 'x'.repeat(32));
  }

  it('usa padrões seguros e não confia em proxy por padrão', () => {
    definirBase();

    const env = loadEnv();

    expect(env.TRUST_PROXY).toBe(false);
    expect(limitesDoEnv(env)).toEqual({
      loginPorEmail: { max: 5, janelaMs: 900_000 },
      loginPorIp: { max: 20, janelaMs: 900_000 },
      cadastroPorIp: { max: 20, janelaMs: 900_000 },
      conviteInvalidoPorIp: { max: 5, janelaMs: 900_000 },
    });
  });

  it('lê os valores configurados', () => {
    definirBase();
    vi.stubEnv('LIMITE_JANELA_MINUTOS', '10');
    vi.stubEnv('LIMITE_LOGIN_POR_EMAIL', '3');
    vi.stubEnv('TRUST_PROXY', '1');

    const env = loadEnv();

    expect(env.TRUST_PROXY).toBe(1);
    expect(limitesDoEnv(env).loginPorEmail).toEqual({ max: 3, janelaMs: 600_000 });
  });

  it.each([
    ['LIMITE_LOGIN_POR_EMAIL', '0'],
    ['LIMITE_LOGIN_POR_EMAIL', 'muitos'],
    ['LIMITE_JANELA_MINUTOS', '0'],
    ['TRUST_PROXY', 'true'],
  ])('recusa %s=%s na inicialização', (nome, valor) => {
    definirBase();
    vi.stubEnv(nome, valor);

    expect(() => loadEnv()).toThrow();
  });
});

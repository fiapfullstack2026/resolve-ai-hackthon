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

/** Variáveis obrigatórias mínimas para `loadEnv`. */
function definirBase() {
  vi.stubEnv('MONGODB_URI', 'mongodb://127.0.0.1:27017/teste');
  vi.stubEnv('JWT_SECRET', 'x'.repeat(32));
  vi.stubEnv('SMTP_HOST', 'mailpit');
  vi.stubEnv('EMAIL_REMETENTE', 'Resolve Aí <no-reply@resolve-ai.local>');
  vi.stubEnv('APP_URL_BASE', 'http://localhost:5173');
}

describe('loadEnv', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('libera localhost e 127.0.0.1 no CORS quando CORS_ORIGIN não é definido', () => {
    definirBase();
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

  it('usa padrões seguros e não confia em proxy por padrão', () => {
    definirBase();

    const env = loadEnv();

    expect(env.TRUST_PROXY).toBe(false);
    expect(limitesDoEnv(env)).toEqual({
      loginPorEmail: { max: 5, janelaMs: 900_000 },
      loginPorIp: { max: 20, janelaMs: 900_000 },
      cadastroPorIp: { max: 20, janelaMs: 900_000 },
      conviteInvalidoPorIp: { max: 5, janelaMs: 900_000 },
      recuperacaoPorEmail: { max: 3, janelaMs: 900_000 },
      recuperacaoPorIp: { max: 10, janelaMs: 900_000 },
      redefinicaoPorIp: { max: 10, janelaMs: 900_000 },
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

describe('configuração de e-mail e recuperação de senha', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('usa padrões e lê as variáveis de SMTP e do link', () => {
    definirBase();

    const env = loadEnv();

    expect(env).toMatchObject({
      SMTP_HOST: 'mailpit', SMTP_PORT: 587, SMTP_SECURE: false, EMAIL_REMETENTE: 'Resolve Aí <no-reply@resolve-ai.local>',
      APP_URL_BASE: 'http://localhost:5173', REDEFINICAO_SENHA_VALIDADE_MINUTOS: 30,
    });
    expect(env.SMTP_USER).toBeUndefined();
  });

  it.each(['SMTP_HOST', 'EMAIL_REMETENTE', 'APP_URL_BASE'])('recusa a inicialização sem %s', (nome) => {
    definirBase();
    vi.stubEnv(nome, undefined);

    expect(() => loadEnv()).toThrow();
  });

  it.each([
    ['APP_URL_BASE', 'localhost:5173'],
    ['APP_URL_BASE', 'ftp://localhost'],
    ['SMTP_PORT', '0'],
    ['SMTP_SECURE', 'talvez'],
    ['REDEFINICAO_SENHA_VALIDADE_MINUTOS', '1'],
    ['LIMITE_RECUPERACAO_POR_EMAIL', '0'],
  ])('recusa %s=%s', (nome, valor) => {
    definirBase();
    vi.stubEnv(nome, valor);

    expect(() => loadEnv()).toThrow();
  });

  it('trata SMTP_USER e SMTP_PASSWORD vazios (como o Compose repassa) como ausentes', () => {
    definirBase();
    vi.stubEnv('SMTP_USER', '');
    vi.stubEnv('SMTP_PASSWORD', '');

    const env = loadEnv();

    expect(env.SMTP_USER).toBeUndefined();
    expect(env.SMTP_PASSWORD).toBeUndefined();
  });

  it('exige usuário e senha do SMTP juntos', () => {
    definirBase();
    vi.stubEnv('SMTP_USER', 'conta');
    expect(() => loadEnv()).toThrow();

    vi.stubEnv('SMTP_PASSWORD', 'senha-de-app');
    expect(loadEnv()).toMatchObject({ SMTP_USER: 'conta', SMTP_PASSWORD: 'senha-de-app' });
  });

  it('em produção, o link do e-mail exige HTTPS', () => {
    definirBase();
    vi.stubEnv('NODE_ENV', 'production');
    expect(() => loadEnv()).toThrow(/HTTPS/);

    vi.stubEnv('APP_URL_BASE', 'https://app.example.com');
    expect(loadEnv().APP_URL_BASE).toBe('https://app.example.com');
  });
});

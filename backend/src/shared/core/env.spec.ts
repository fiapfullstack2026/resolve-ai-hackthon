import { afterEach, describe, expect, it, vi } from 'vitest';
import { corsOriginSchema, loadEnv } from './env.js';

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

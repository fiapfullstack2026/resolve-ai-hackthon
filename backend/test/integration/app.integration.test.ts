import { once } from 'node:events';
import type { Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { LIMITES_TESTE, RECUPERACAO_TESTE, SESSAO_TESTE } from './config-teste.js';
import { conectarBancoDeTeste } from './mongo-test.js';

describe('API HTTP', () => {
  let server: Server;
  let baseUrl: string;

  beforeAll(async () => {
    server = createApp(['http://localhost:5173', 'http://127.0.0.1:5173'], SESSAO_TESTE, LIMITES_TESTE, RECUPERACAO_TESTE).listen(0, '127.0.0.1');
    await once(server, 'listening');
    const address = server.address();
    if (!address || typeof address === 'string') {
      throw new Error('Não foi possível determinar a porta da API de teste.');
    }
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterAll(async () => {
    if (!server?.listening) return;
    await new Promise<void>((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  });

  it('retorna 503 no health check quando o MongoDB está desconectado', async () => {
    const response = await fetch(`${baseUrl}/health`);

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ status: 'indisponivel' });
  });

  it('retorna 200 no health check quando o MongoDB está conectado', async () => {
    const encerrarBanco = await conectarBancoDeTeste();
    try {
      const response = await fetch(`${baseUrl}/health`);

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ status: 'ok' });
    } finally {
      await encerrarBanco();
    }
  });

  const preflight = (origem: string) => fetch(`${baseUrl}/api/v1/auth/cadastro`, {
    method: 'OPTIONS',
    headers: {
      Origin: origem,
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'content-type',
    },
  });

  it.each(['http://localhost:5173', 'http://127.0.0.1:5173'])(
    'libera o preflight do cadastro para a origem %s',
    async (origem) => {
      const response = await preflight(origem);

      expect(response.status).toBe(204);
      expect(response.headers.get('access-control-allow-origin')).toBe(origem);
    },
  );

  it('não libera o CORS para uma origem fora da lista', async () => {
    const response = await preflight('http://evil.example');

    expect(response.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('publica o contrato OpenAPI pela rota HTTP', async () => {
    const response = await fetch(`${baseUrl}/openapi.json`);

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      info: { title: 'Resolve Aí — API' },
      paths: { '/api/v1/ocorrencias': expect.any(Object) },
    });
  });
});

import { once } from 'node:events';
import type { Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { conectarBancoDeTeste } from './mongo-test.js';

describe('API HTTP', () => {
  let server: Server;
  let baseUrl: string;

  beforeAll(async () => {
    server = createApp('http://localhost:5173').listen(0, '127.0.0.1');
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

  it('publica o contrato OpenAPI pela rota HTTP', async () => {
    const response = await fetch(`${baseUrl}/openapi.json`);

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      info: { title: 'Resolve Aí — API' },
      paths: { '/api/v1/ocorrencias': expect.any(Object) },
    });
  });
});

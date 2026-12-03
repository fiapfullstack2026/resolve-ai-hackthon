import cors from 'cors';
import express from 'express';
import mongoose from 'mongoose';
import swaggerUi from 'swagger-ui-express';
import { criarGestorRouter } from './features/gestor/gestor.routes.js';
import { criarIdentidadeRouter } from './features/identidade/identidade.routes.js';
import type { ConfigSessao } from './features/identidade/token.js';
import { criarSolicitanteRouter } from './features/solicitante/solicitante.routes.js';
import { criarAcesso } from './shared/core/auth.js';
import { tratarErros } from './shared/core/http-errors.js';
import openApi from './shared/core/openapi.json' with { type: 'json' };

export function createApp(corsOrigin: string | string[], sessao: ConfigSessao) {
  const app = express();
  const acesso = criarAcesso(sessao);

  app.disable('x-powered-by');
  app.use(cors({ origin: corsOrigin }));
  app.use(express.json());

  app.get('/health', (_request, response) => {
    const connected = mongoose.connection.readyState === 1;
    response.status(connected ? 200 : 503).json({ status: connected ? 'ok' : 'indisponivel' });
  });

  app.get('/openapi.json', (_request, response) => {
    response.json(openApi);
  });
  app.use('/docs', swaggerUi.serve, swaggerUi.setup(openApi));
  app.use('/api/v1', criarIdentidadeRouter(sessao, acesso), criarSolicitanteRouter(acesso), criarGestorRouter(acesso));

  app.use((_request, response) => {
    response.status(404).json({ codigo: 'NAO_ENCONTRADO', mensagem: 'Rota não encontrada.' });
  });
  app.use(tratarErros);

  return app;
}

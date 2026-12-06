import cors from 'cors';
import express from 'express';
import mongoose from 'mongoose';
import swaggerUi from 'swagger-ui-express';
import { criarGestorRouter } from './features/gestor/gestor.routes.js';
import { criarIdentidadeRouter } from './features/identidade/identidade.routes.js';
import { type ConfigLimites, criarLimitadoresIdentidade } from './features/identidade/limites.js';
import type { ConfigRecuperacao } from './features/identidade/identidade.service.js';
import type { ConfigSessao } from './features/identidade/token.js';
import { criarSolicitanteRouter } from './features/solicitante/solicitante.routes.js';
import { criarAcesso } from './shared/core/auth.js';
import { tratarErros } from './shared/core/http-errors.js';
import openApi from './shared/core/openapi.json' with { type: 'json' };
import { criarArmazenamentoDeImagens } from './shared/ocorrencias/imagens.js';

export interface OpcoesApp {
  /** Passado a `app.set('trust proxy', ...)`: `false` ou o número de proxies confiáveis. Veja `TRUST_PROXY`. */
  trustProxy?: boolean | number;
  /** Pasta das imagens das ocorrências. Veja `UPLOAD_DIR`. */
  uploadDir?: string;
}

export function createApp(corsOrigin: string | string[], sessao: ConfigSessao, limites: ConfigLimites, recuperacao: ConfigRecuperacao, { trustProxy = false, uploadDir = './uploads' }: OpcoesApp = {}) {
  const app = express();
  const acesso = criarAcesso(sessao);

  app.disable('x-powered-by');
  app.set('trust proxy', trustProxy);
  // Retry-After precisa estar exposto para o frontend (outra origem) mostrar o tempo de espera do 429.
  app.use(cors({ origin: corsOrigin, exposedHeaders: ['Retry-After'] }));
  app.use(express.json());

  app.get('/health', (_request, response) => {
    const connected = mongoose.connection.readyState === 1;
    response.status(connected ? 200 : 503).json({ status: connected ? 'ok' : 'indisponivel' });
  });

  app.get('/openapi.json', (_request, response) => {
    response.json(openApi);
  });
  app.use('/docs', swaggerUi.serve, swaggerUi.setup(openApi));
  app.use('/api/v1', criarIdentidadeRouter(sessao, acesso, criarLimitadoresIdentidade(limites), recuperacao), criarSolicitanteRouter(acesso, criarArmazenamentoDeImagens(uploadDir)), criarGestorRouter(acesso));

  app.use((_request, response) => {
    response.status(404).json({ codigo: 'NAO_ENCONTRADO', mensagem: 'Rota não encontrada.' });
  });
  app.use(tratarErros);

  return app;
}

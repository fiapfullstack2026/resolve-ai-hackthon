import { Router } from 'express';
import { notImplemented } from '../../shared/core/not-implemented.js';

export const solicitanteRouter = Router();

solicitanteRouter.post('/ocorrencias', notImplemented);
solicitanteRouter.get('/ocorrencias/minhas', notImplemented);
solicitanteRouter.get('/ocorrencias/:id', notImplemented);
solicitanteRouter.get('/ocorrencias/:id/historico', notImplemented);
solicitanteRouter.get('/ocorrencias/:id/imagem', notImplemented);
solicitanteRouter.post('/ocorrencias/:id/comentarios', notImplemented);
solicitanteRouter.post('/ocorrencias/:id/avaliacao', notImplemented);

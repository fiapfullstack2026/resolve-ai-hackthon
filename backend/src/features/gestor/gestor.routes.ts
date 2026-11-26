import { Router } from 'express';
import { notImplemented } from '../../shared/core/not-implemented.js';

export const gestorRouter = Router();

gestorRouter.get('/gestao/ocorrencias', notImplemented);
gestorRouter.patch('/gestao/ocorrencias/:id/prioridade', notImplemented);
gestorRouter.patch('/gestao/ocorrencias/:id/responsavel', notImplemented);
gestorRouter.patch('/gestao/ocorrencias/:id/status', notImplemented);
gestorRouter.get('/gestao/dashboard', notImplemented);

import { Router } from 'express';
import { notImplemented } from '../../shared/core/not-implemented.js';

export const identidadeRouter = Router();

identidadeRouter.post('/auth/cadastro', notImplemented);
identidadeRouter.post('/auth/login', notImplemented);
identidadeRouter.get('/auth/me', notImplemented);

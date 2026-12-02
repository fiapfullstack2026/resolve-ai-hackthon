import { Router } from 'express';
import { entradaInvalida } from '../../shared/core/http-errors.js';
import { notImplemented } from '../../shared/core/not-implemented.js';
import { cadastroSchema } from './identidade.schemas.js';
import { cadastrarSolicitante } from './identidade.service.js';

export const identidadeRouter = Router();

identidadeRouter.post('/auth/cadastro', async (request, response) => {
  const entrada = cadastroSchema.safeParse(request.body);
  if (!entrada.success) throw entradaInvalida();

  const usuario = await cadastrarSolicitante(entrada.data);
  response.status(201).json(usuario.toJSON());
});
identidadeRouter.post('/auth/login', notImplemented);
identidadeRouter.get('/auth/me', notImplemented);

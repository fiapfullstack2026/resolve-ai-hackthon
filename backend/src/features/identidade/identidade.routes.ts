import { Router } from 'express';
import { entradaInvalida } from '../../shared/core/http-errors.js';
import type { Acesso } from '../../shared/core/auth.js';
import { cadastroSchema, loginSchema } from './identidade.schemas.js';
import { autenticar, cadastrarSolicitante } from './identidade.service.js';
import type { ConfigSessao } from './token.js';

export function criarIdentidadeRouter(sessao: ConfigSessao, { autenticado }: Acesso) {
  const router = Router();

  router.post('/auth/cadastro', async (request, response) => {
    const entrada = cadastroSchema.safeParse(request.body);
    if (!entrada.success) throw entradaInvalida();

    const usuario = await cadastrarSolicitante(entrada.data);
    response.status(201).json(usuario.toJSON());
  });

  router.post('/auth/login', async (request, response) => {
    const entrada = loginSchema.safeParse(request.body);
    if (!entrada.success) throw entradaInvalida();

    const { token, usuario } = await autenticar(entrada.data, sessao);
    response.json({ token, usuario: usuario.toJSON() });
  });

  router.get('/auth/me', autenticado, (request, response) => {
    // `autenticado` garante o usuário; o toJSON omite o senhaHash.
    response.json(request.usuario?.toJSON());
  });

  return router;
}

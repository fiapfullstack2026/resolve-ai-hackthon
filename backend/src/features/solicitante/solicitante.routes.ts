import { Router } from 'express';
import type { Acesso } from '../../shared/core/auth.js';
import { notImplemented } from '../../shared/core/not-implemented.js';

/** Permissões conforme `x-perfis` do OpenAPI. */
export function criarSolicitanteRouter({ autenticado, comPerfil }: Acesso) {
  const router = Router();
  const soSolicitante = [autenticado, comPerfil('SOLICITANTE')];
  const ambos = [autenticado, comPerfil('SOLICITANTE', 'GESTOR')];

  router.post('/ocorrencias', soSolicitante, notImplemented);
  router.get('/ocorrencias/minhas', soSolicitante, notImplemented);
  router.get('/ocorrencias/:id', ambos, notImplemented);
  router.get('/ocorrencias/:id/historico', ambos, notImplemented);
  router.get('/ocorrencias/:id/imagem', ambos, notImplemented);
  router.post('/ocorrencias/:id/comentarios', ambos, notImplemented);
  router.post('/ocorrencias/:id/avaliacao', soSolicitante, notImplemented);

  return router;
}

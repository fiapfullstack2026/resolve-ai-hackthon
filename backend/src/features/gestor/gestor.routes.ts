import { Router } from 'express';
import type { Acesso } from '../../shared/core/auth.js';
import { notImplemented } from '../../shared/core/not-implemented.js';

/** Todas as rotas de gestão são exclusivas do GESTOR (`x-perfis` do OpenAPI). */
export function criarGestorRouter({ autenticado, comPerfil }: Acesso) {
  const router = Router();
  const soGestor = [autenticado, comPerfil('GESTOR')];

  router.get('/gestao/ocorrencias', soGestor, notImplemented);
  router.patch('/gestao/ocorrencias/:id/prioridade', soGestor, notImplemented);
  router.patch('/gestao/ocorrencias/:id/responsavel', soGestor, notImplemented);
  router.patch('/gestao/ocorrencias/:id/status', soGestor, notImplemented);
  router.get('/gestao/dashboard', soGestor, notImplemented);

  return router;
}

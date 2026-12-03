import type { Usuario } from './identidade.api';

/** Área inicial de cada perfil, usada após o login. */
export function areaDoPerfil(perfil: Usuario['perfil']) {
  return perfil === 'GESTOR' ? '/gestor' : '/solicitante';
}

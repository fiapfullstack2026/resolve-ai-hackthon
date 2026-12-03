import { Navigate, Outlet } from 'react-router-dom';
import { areaDoPerfil } from './area-do-perfil';
import type { Usuario } from './identidade.api';
import { useSessao } from './sessao-context';

/** Decisão de navegação, separada da renderização para ser testada sozinha. */
export function destinoDaRota(perfilDaSessao: Usuario['perfil'] | undefined, perfilExigido: Usuario['perfil']) {
  if (!perfilDaSessao) return '/login';
  return perfilDaSessao === perfilExigido ? null : areaDoPerfil(perfilDaSessao);
}

/**
 * Protege um grupo de rotas por perfil. Sem sessão, vai ao login; com o perfil errado, volta à área do próprio perfil.
 * Isso só orienta a navegação: quem autoriza é a API (401/403).
 */
export function RotaProtegida({ perfil }: { perfil: Usuario['perfil'] }) {
  const { sessao, verificando } = useSessao();

  if (verificando) {
    return <p role="status" className="p-8 text-muted">Verificando sua sessão…</p>;
  }
  const destino = destinoDaRota(sessao?.usuario.perfil, perfil);
  if (destino) return <Navigate to={destino} replace />;
  return <Outlet />;
}

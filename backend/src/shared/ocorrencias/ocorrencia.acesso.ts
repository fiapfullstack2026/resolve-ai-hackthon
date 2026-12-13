import { Types } from 'mongoose';
import { condominiosPermitidos, type UsuarioDaSessao } from '../core/auth.js';

type UsuarioDoFiltro = Pick<UsuarioDaSessao, 'perfil' | 'condominioId' | 'condominios'> & { _id: Types.ObjectId };

/**
 * Filtro MongoDB das ocorrências que o usuário da sessão pode ver.
 * SOLICITANTE: só as que ele abriu, no próprio condomínio. GESTOR: as dos condomínios vinculados.
 * Sem vínculo, `$in: []` não encontra nada. Separado do repositório para a regra ser testada sem MongoDB.
 */
export function filtroDeVisibilidade(usuario: UsuarioDoFiltro) {
  const noCondominio = { condominioId: { $in: condominiosPermitidos(usuario) } };
  return usuario.perfil === 'SOLICITANTE' ? { ...noCondominio, solicitante: usuario._id } : noCondominio;
}

/**
 * Filtro de uma ocorrência pelo id, dentro da visibilidade do usuário. Fora dela a consulta não encontra nada, e a
 * rota responde 404 como se a ocorrência não existisse. Espera um id já validado (`objectIdSchema`).
 */
export function filtroDaOcorrenciaVisivel(id: string, usuario: UsuarioDoFiltro) {
  return { ...filtroDeVisibilidade(usuario), _id: new Types.ObjectId(id) };
}

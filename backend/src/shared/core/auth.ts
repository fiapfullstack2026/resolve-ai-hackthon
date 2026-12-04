import type { Request, RequestHandler } from 'express';
import { type HydratedDocument, Types } from 'mongoose';
import { type ConfigSessao, verificarToken } from '../../features/identidade/token.js';
import type { IUser, Perfil } from '../../features/identidade/user.model.js';
import { buscarUsuarioPorId } from '../../features/identidade/user.repository.js';
import { acessoNegado, naoAutenticado } from './http-errors.js';

/** Usuário da sessão, disponível em `request.usuario` depois de `autenticado`. */
export type UsuarioDaSessao = HydratedDocument<IUser>;

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      usuario?: UsuarioDaSessao;
    }
  }
}

/** Extrai o token de `Authorization: Bearer <token>`; `null` se ausente ou fora do esquema. */
export function extrairBearer(cabecalho: string | undefined) {
  const partes = cabecalho?.split(' ');
  return partes?.length === 2 && partes[0].toLowerCase() === 'bearer' && partes[1] ? partes[1] : null;
}

/**
 * Um token emitido antes da última troca de senha não vale mais. O `iat` tem precisão de segundos, então a troca é
 * truncada para segundos: um login feito logo após a troca (mesmo segundo) continua válido.
 */
export function sessaoRevogadaPelaTrocaDeSenha(emitidoEm: number | undefined, senhaAlteradaEm: Date | undefined) {
  if (!senhaAlteradaEm) return false;
  return emitidoEm === undefined || emitidoEm < Math.floor(senhaAlteradaEm.getTime() / 1000);
}

/**
 * Decisão de autorização: `null` libera; `401` sem usuário autenticado; `403` com perfil fora da lista.
 * Separada do Express para ser testada sem HTTP.
 */
export function decidirAcesso(perfil: Perfil | undefined, permitidos: readonly Perfil[]) {
  if (!perfil) return naoAutenticado();
  return permitidos.includes(perfil) ? null : acessoNegado();
}

export function criarAcesso(config: ConfigSessao) {
  /** Exige token válido de um usuário que ainda existe. O perfil vale o do banco, não o da claim. */
  const autenticado: RequestHandler = async (request, _response, next) => {
    const token = extrairBearer(request.header('authorization'));
    const claims = token ? verificarToken(token, config) : null;
    const usuario = claims ? await buscarUsuarioPorId(claims.id) : null;
    if (!usuario || sessaoRevogadaPelaTrocaDeSenha(claims?.emitidoEm, usuario.senhaAlteradaEm)) throw naoAutenticado();
    request.usuario = usuario;
    next();
  };

  /** Use depois de `autenticado`. Responde 403 se o perfil não estiver em `perfis`. */
  const comPerfil = (...perfis: Perfil[]): RequestHandler => (request: Request, _response, next) => {
    const erro = decidirAcesso(request.usuario?.perfil, perfis);
    if (erro) throw erro;
    next();
  };

  return { autenticado, comPerfil };
}

export type Acesso = ReturnType<typeof criarAcesso>;

/**
 * Condomínios que o usuário da sessão pode acessar: o próprio (SOLICITANTE) ou os vinculados (GESTOR).
 * Use como filtro de toda consulta de ocorrência, por exemplo `{ condominioId: { $in: condominiosPermitidos(request.usuario) } }`.
 * O condomínio nunca vem do cliente (corpo, query ou URL). Sem vínculo, retorna lista vazia e a consulta não encontra nada.
 */
export function condominiosPermitidos(usuario: Pick<UsuarioDaSessao, 'perfil' | 'condominioId' | 'condominios'>): Types.ObjectId[] {
  const vinculos = usuario.perfil === 'GESTOR' ? usuario.condominios ?? [] : usuario.condominioId ? [usuario.condominioId] : [];
  // O vínculo pode vir populado ({ _id, nome }) ou só como id.
  return vinculos.map((vinculo) => new Types.ObjectId(String((vinculo as { _id?: unknown })._id ?? vinculo)));
}

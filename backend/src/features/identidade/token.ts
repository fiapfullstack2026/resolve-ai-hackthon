import jwt, { type SignOptions } from 'jsonwebtoken';
import { PERFIS, type Perfil } from './user.model.js';

export interface ConfigSessao {
  jwtSecret: string;
  /** Duração no formato do `ms`, como "1h". Validada em `loadEnv`. */
  jwtExpiresIn: string;
}

export const ALGORITMO_JWT = 'HS256';

/**
 * Emite o token da sessão. Claims: `sub` = id do usuário, `perfil` = SOLICITANTE ou GESTOR,
 * `iat` e `exp`. Quem valida o token (#3) deve exigir o mesmo algoritmo.
 */
export function emitirToken(usuario: { id: string; perfil: Perfil }, config: ConfigSessao) {
  return jwt.sign({ perfil: usuario.perfil }, config.jwtSecret, {
    algorithm: ALGORITMO_JWT,
    subject: usuario.id,
    expiresIn: config.jwtExpiresIn as SignOptions['expiresIn'],
  });
}

/**
 * Valida assinatura (só HS256), expiração e a forma das claims. Devolve o id e o perfil do token
 * e o instante de emissão, ou `null` para qualquer token inválido, sem detalhar o motivo.
 */
export function verificarToken(token: string, config: ConfigSessao): { id: string; perfil: Perfil; emitidoEm?: number } | null {
  try {
    const claims = jwt.verify(token, config.jwtSecret, { algorithms: [ALGORITMO_JWT] });
    if (typeof claims === 'string' || typeof claims.sub !== 'string') return null;
    if (!PERFIS.includes(claims.perfil as Perfil)) return null;
    // `emitidoEm` é o `iat` em segundos; quem valida a sessão compara com a última troca de senha.
    return { id: claims.sub, perfil: claims.perfil as Perfil, emitidoEm: typeof claims.iat === 'number' ? claims.iat : undefined };
  } catch {
    return null;
  }
}

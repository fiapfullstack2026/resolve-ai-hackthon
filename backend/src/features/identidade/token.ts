import jwt, { type SignOptions } from 'jsonwebtoken';
import type { Perfil } from './user.model.js';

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

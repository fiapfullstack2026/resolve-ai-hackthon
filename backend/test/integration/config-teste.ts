import type { ConfigSessao } from '../../src/features/identidade/token.js';

export const SESSAO_TESTE: ConfigSessao = {
  jwtSecret: 'segredo-de-teste-com-pelo-menos-32-caracteres',
  jwtExpiresIn: '1h',
};

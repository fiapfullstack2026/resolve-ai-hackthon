import type { ConfigLimites } from '../../src/features/identidade/limites.js';
import type { ConfigSessao } from '../../src/features/identidade/token.js';

export const SESSAO_TESTE: ConfigSessao = {
  jwtSecret: 'segredo-de-teste-com-pelo-menos-32-caracteres',
  jwtExpiresIn: '1h',
};

const FOLGADO = { max: 1000, janelaMs: 60_000 };

/** Limites que não atrapalham os testes de outros fluxos. O comportamento do limite é testado em `limites.integration.test.ts`. */
export const LIMITES_TESTE: ConfigLimites = {
  loginPorEmail: FOLGADO,
  loginPorIp: FOLGADO,
  cadastroPorIp: FOLGADO,
  conviteInvalidoPorIp: FOLGADO,
};

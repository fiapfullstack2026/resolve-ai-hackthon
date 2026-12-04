import { criarLimitador, type Limitador, type RegraLimite } from '../../shared/core/limite-tentativas.js';

/** Regras de limite das rotas públicas de autenticação. Os valores vêm de `loadEnv`. */
export interface ConfigLimites {
  /** Falhas de login por e-mail normalizado, contado mesmo quando a conta não existe. */
  loginPorEmail: RegraLimite;
  /** Falhas de login por IP. Mais folgado que o do e-mail, porque vários moradores podem sair pelo mesmo IP. */
  loginPorIp: RegraLimite;
  /** Cadastros tentados por IP, com qualquer resultado. */
  cadastroPorIp: RegraLimite;
  /** Cadastros com convite inválido por IP. É o limite que protege o código de convite. */
  conviteInvalidoPorIp: RegraLimite;
  /** Pedidos de redefinição por e-mail, existente ou não. Limita o envio de e-mails a uma mesma pessoa. */
  recuperacaoPorEmail: RegraLimite;
  /** Pedidos de redefinição por IP. */
  recuperacaoPorIp: RegraLimite;
  /** Tentativas de redefinir com um token, por IP. */
  redefinicaoPorIp: RegraLimite;
}

export interface LimitadoresIdentidade {
  loginPorEmail: Limitador;
  loginPorIp: Limitador;
  cadastroPorIp: Limitador;
  conviteInvalidoPorIp: Limitador;
  recuperacaoPorEmail: Limitador;
  recuperacaoPorIp: Limitador;
  redefinicaoPorIp: Limitador;
}

export function criarLimitadoresIdentidade(config: ConfigLimites): LimitadoresIdentidade {
  return {
    loginPorEmail: criarLimitador(config.loginPorEmail),
    loginPorIp: criarLimitador(config.loginPorIp),
    cadastroPorIp: criarLimitador(config.cadastroPorIp),
    conviteInvalidoPorIp: criarLimitador(config.conviteInvalidoPorIp),
    recuperacaoPorEmail: criarLimitador(config.recuperacaoPorEmail),
    recuperacaoPorIp: criarLimitador(config.recuperacaoPorIp),
    redefinicaoPorIp: criarLimitador(config.redefinicaoPorIp),
  };
}

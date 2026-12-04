import type { ConfigRecuperacao } from '../../src/features/identidade/identidade.service.js';
import type { ConfigLimites } from '../../src/features/identidade/limites.js';
import type { MensagemEmail } from '../../src/shared/core/email.js';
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
  recuperacaoPorEmail: FOLGADO,
  recuperacaoPorIp: FOLGADO,
  redefinicaoPorIp: FOLGADO,
};

/** E-mails "enviados" ficam em memória; nenhum teste fala com SMTP de verdade. */
export function criarEmailsDeTeste() {
  const enviados: MensagemEmail[] = [];
  const config: ConfigRecuperacao = {
    enviador: { enviar: async (mensagem) => { enviados.push(mensagem); } },
    urlBase: 'http://localhost:5173',
    validadeMinutos: 30,
  };
  /** O pedido responde 202 antes do envio, então os testes esperam o e-mail chegar. */
  async function aguardarEmail(para: string, tentativas = 50) {
    for (let i = 0; i < tentativas; i += 1) {
      const mensagem = enviados.find((m) => m.para === para);
      if (mensagem) return mensagem;
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    return undefined;
  }
  /** Token do link do e-mail (fragmento `#token=`). */
  const tokenDo = (mensagem: MensagemEmail) => /#token=([\w-]+)/.exec(mensagem.texto)?.[1] ?? '';
  return { enviados, config, aguardarEmail, tokenDo };
}

export const RECUPERACAO_TESTE = criarEmailsDeTeste().config;

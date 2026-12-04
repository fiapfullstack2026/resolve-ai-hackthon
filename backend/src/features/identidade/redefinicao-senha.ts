import { createHash, randomBytes } from 'node:crypto';

/** 32 bytes aleatórios (256 bits) em base64url, 43 caracteres. */
export const gerarTokenDeRedefinicao = () => randomBytes(32).toString('base64url');

/** O banco guarda só o hash. Quem tem o banco não consegue montar o link. */
export const hashTokenDeRedefinicao = (token: string) => createHash('sha256').update(token.trim()).digest('hex');

export const VALIDADE_PADRAO_MINUTOS = 30;

/**
 * Link do e-mail. O token vai no fragmento (`#token=`), que o navegador não envia ao servidor nem no `Referer`,
 * então não aparece em logs de acesso. A base vem da configuração, nunca dos cabeçalhos da requisição.
 */
export function montarLinkDeRedefinicao(urlBase: string, token: string) {
  return `${urlBase.replace(/\/+$/, '')}/redefinir-senha#token=${token}`;
}

export function montarEmailDeRedefinicao({ nome, link, validadeMinutos }: { nome: string; link: string; validadeMinutos: number }) {
  return {
    assunto: 'Redefinir sua senha no Resolve Aí',
    texto: [
      `Olá, ${nome}.`,
      '',
      'Recebemos um pedido para redefinir a senha da sua conta no Resolve Aí. Para escolher uma nova senha, abra o link abaixo:',
      '',
      link,
      '',
      `O link vale por ${validadeMinutos} minutos e só pode ser usado uma vez.`,
      '',
      'Se você não fez esse pedido, ignore este e-mail: sua senha continua a mesma.',
    ].join('\n'),
  };
}

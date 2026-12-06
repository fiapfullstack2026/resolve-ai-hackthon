import type { ErrorRequestHandler, Response } from 'express';

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly codigo: string,
    readonly mensagem: string,
    /** Segundos até a próxima tentativa; vira o cabeçalho `Retry-After`. */
    readonly retryAfter?: number,
  ) {
    super(mensagem);
    this.name = 'HttpError';
  }
}

export function enviarErro(response: Response, erro: HttpError) {
  if (erro.retryAfter !== undefined) response.set('Retry-After', String(erro.retryAfter));
  response.status(erro.status).json({ codigo: erro.codigo, mensagem: erro.mensagem });
}

export const entradaInvalida = () =>
  new HttpError(400, 'ENTRADA_INVALIDA', 'Confira os dados enviados.');

export const naoAutenticado = () =>
  new HttpError(401, 'NAO_AUTENTICADO', 'Credenciais ou token inválidos.');

function isJsonMalformado(error: unknown) {
  return error instanceof SyntaxError
    && (error as { type?: string }).type === 'entity.parse.failed';
}

export const tratarErros: ErrorRequestHandler = (error, _request, response, _next) => {
  if (error instanceof HttpError) {
    enviarErro(response, error);
    return;
  }
  if (isJsonMalformado(error)) {
    enviarErro(response, entradaInvalida());
    return;
  }
  console.error('Erro inesperado na API.', error instanceof Error ? error.name : 'desconhecido');
  enviarErro(response, new HttpError(500, 'ERRO_INTERNO', 'Não foi possível concluir a operação.'));
};

export const acessoNegado = () =>
  new HttpError(403, 'ACESSO_NEGADO', 'Seu perfil não permite esta operação.');

/** Recurso inexistente ou fora da visibilidade do usuário: a mesma resposta nos dois casos, para não revelar que ele existe. */
export const naoEncontrado = () =>
  new HttpError(404, 'NAO_ENCONTRADO', 'Recurso não encontrado.');

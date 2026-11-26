import type { RequestHandler } from 'express';

export const notImplemented: RequestHandler = (_request, response) => {
  response.status(501).json({
    codigo: 'NAO_IMPLEMENTADO',
    mensagem: 'Esta operação está prevista no contrato da API.',
  });
};

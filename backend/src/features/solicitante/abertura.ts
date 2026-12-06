import type { RequestHandler } from 'express';
import multer from 'multer';
import type { Types } from 'mongoose';
import type { z } from 'zod';
import { entradaInvalida } from '../../shared/core/http-errors.js';
import { TAMANHO_MAXIMO_IMAGEM } from '../../shared/ocorrencias/imagens.js';
import type { IOcorrencia } from '../../shared/ocorrencias/ocorrencia.model.js';
import type { aberturaSchema } from './solicitante.schemas.js';

export type NovaOcorrencia = Omit<IOcorrencia, 'createdAt' | 'updatedAt'>;

/**
 * Ocorrência recém-aberta: os campos informados, o solicitante e o condomínio da sessão e a referência interna da
 * imagem. Começa ABERTA, com prioridade MEDIA, sem responsável e com histórico vazio. Os valores iniciais ficam
 * explícitos aqui, e não só nos defaults do model, para o cliente nunca conseguir alterá-los.
 */
export function novaOcorrencia(
  entrada: z.infer<typeof aberturaSchema>,
  dono: { solicitante: Types.ObjectId; condominioId: Types.ObjectId },
  imagem: string,
): NovaOcorrencia {
  return {
    ...entrada,
    imagem,
    solicitante: dono.solicitante,
    condominioId: dono.condominioId,
    status: 'ABERTA',
    prioridade: 'MEDIA',
    responsavel: null,
    solucao: null,
    avaliacao: null,
    comentarios: [],
    historico: [],
  };
}

const upload = multer({
  // Em memória: a assinatura da imagem é conferida antes de qualquer gravação em disco.
  storage: multer.memoryStorage(),
  limits: {
    fileSize: TAMANHO_MAXIMO_IMAGEM,
    files: 1,
    fields: 10,
    fieldSize: 64 * 1024,
    parts: 12,
  },
}).single('imagem');

/**
 * Lê o multipart da abertura (`imagem` e os campos de texto). Arquivo grande demais, outro campo de arquivo ou corpo
 * malformado viram o mesmo 400 genérico das demais entradas inválidas.
 */
export const receberAbertura: RequestHandler = (request, response, next) => {
  upload(request, response, (erro: unknown) => next(erro ? entradaInvalida() : undefined));
};

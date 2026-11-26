import { z } from 'zod';
import { PRIORIDADES, STATUS } from '../../shared/ocorrencias/ocorrencia.model.js';
import {
  objectIdSchema, paginacaoSchema, textoObrigatorio,
} from '../../shared/ocorrencias/ocorrencia.schemas.js';

export const filtrosSchema = paginacaoSchema.extend({
  categoria: textoObrigatorio.optional(),
  status: z.enum(STATUS).optional(),
  prioridade: z.enum(PRIORIDADES).optional(),
}).strict();

export const prioridadeSchema = z.object({ prioridade: z.enum(PRIORIDADES) }).strict();
export const responsavelSchema = z.object({ responsavelId: objectIdSchema }).strict();
export const transicaoSchema = z.discriminatedUnion('novoStatus', [
  z.object({
    novoStatus: z.literal('RESOLVIDA'),
    observacao: textoObrigatorio,
    solucao: textoObrigatorio,
  }).strict(),
  z.object({
    novoStatus: z.enum(['EM_ANALISE', 'EM_ATENDIMENTO', 'CANCELADA']),
    observacao: textoObrigatorio,
  }).strict(),
]);

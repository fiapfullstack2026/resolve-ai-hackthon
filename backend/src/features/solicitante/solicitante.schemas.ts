import { z } from 'zod';
import { objectIdSchema, paginacaoSchema, textoObrigatorio } from '../../shared/ocorrencias/ocorrencia.schemas.js';

// Campos de texto do multipart. O parser (`receberAbertura`) entrega a imagem separadamente, em `request.file`.
export const aberturaSchema = z.object({
  titulo: textoObrigatorio,
  descricao: textoObrigatorio,
  categoria: textoObrigatorio,
  localizacao: textoObrigatorio,
}).strict();

/** Query de `GET /ocorrencias/minhas`: só `page` e `limit`, como no OpenAPI. */
export const minhasOcorrenciasSchema = paginacaoSchema.strict();

/** Parâmetro `{id}` das rotas de uma ocorrência. */
export const ocorrenciaIdSchema = z.object({ id: objectIdSchema });
export const comentarioSchema = z.object({ texto: textoObrigatorio }).strict();
export const avaliacaoSchema = z.object({
  nota: z.number().int().min(1).max(5),
  comentario: textoObrigatorio.optional(),
}).strict();

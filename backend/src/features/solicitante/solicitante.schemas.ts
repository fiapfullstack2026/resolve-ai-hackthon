import { z } from 'zod';
import { textoObrigatorio } from '../../shared/ocorrencias/ocorrencia.schemas.js';

// Campos de texto do multipart. O parser da feature entregará o arquivo separadamente.
export const aberturaSchema = z.object({
  titulo: textoObrigatorio,
  descricao: textoObrigatorio,
  categoria: textoObrigatorio,
  localizacao: textoObrigatorio,
}).strict();

export const comentarioSchema = z.object({ texto: textoObrigatorio }).strict();
export const avaliacaoSchema = z.object({
  nota: z.number().int().min(1).max(5),
  comentario: textoObrigatorio.optional(),
}).strict();

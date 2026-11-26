import { z } from 'zod';

export const textoObrigatorio = z.string().trim().min(1);
export const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i);
export const paginacaoSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).default(20),
});

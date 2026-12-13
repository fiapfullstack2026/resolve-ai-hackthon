import { z } from 'zod';

export const textoObrigatorio = z.string().trim().min(1);
export const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i);
export const paginacaoSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).default(20),
});

/**
 * Quantos documentos pular para chegar à página. `null` quando a conta sai dos inteiros seguros (página ou limite
 * absurdos): nenhuma ocorrência está tão longe, então a página é vazia, sem mandar ao banco um número que ele recusaria.
 */
export function deslocamentoDaPagina(page: number, limit: number) {
  const deslocamento = (page - 1) * limit;
  return Number.isSafeInteger(deslocamento) && Number.isSafeInteger(limit) ? deslocamento : null;
}

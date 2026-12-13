import { describe, expect, it } from 'vitest';
import { deslocamentoDaPagina } from './ocorrencia.schemas.js';

describe('deslocamentoDaPagina', () => {
  it.each([
    [1, 20, 0],
    [2, 20, 20],
    [3, 5, 10],
    [10, 1, 9],
  ])('page %i com limit %i pula %i ocorrências', (page, limit, esperado) => {
    expect(deslocamentoDaPagina(page, limit)).toBe(esperado);
  });

  it.each([
    ['página além dos inteiros seguros', 1e20, 20],
    ['limite além dos inteiros seguros', 1, 1e20],
    ['produto além dos inteiros seguros', 2 ** 30, 2 ** 30],
  ])('devolve null para %s', (_caso, page, limit) => {
    expect(deslocamentoDaPagina(page, limit)).toBeNull();
  });
});

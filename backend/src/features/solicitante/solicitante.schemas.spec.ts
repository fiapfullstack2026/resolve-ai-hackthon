import { describe, expect, it } from 'vitest';
import { aberturaSchema, ocorrenciaIdSchema } from './solicitante.schemas.js';

const ABERTURA = {
  titulo: 'Lâmpada apagada',
  descricao: 'A luminária da entrada está apagada.',
  categoria: 'Iluminação',
  localizacao: 'Bloco A, entrada',
};

describe('aberturaSchema', () => {
  it('aceita os quatro campos de texto e remove espaços nas pontas', () => {
    expect(aberturaSchema.parse({ ...ABERTURA, titulo: '  Lâmpada apagada  ' })).toEqual(ABERTURA);
  });

  it.each(['titulo', 'descricao', 'categoria', 'localizacao'] as const)('exige o campo %s', (campo) => {
    const { [campo]: _removido, ...semCampo } = ABERTURA;

    expect(aberturaSchema.safeParse(semCampo).success).toBe(false);
    expect(aberturaSchema.safeParse({ ...ABERTURA, [campo]: '' }).success).toBe(false);
    expect(aberturaSchema.safeParse({ ...ABERTURA, [campo]: '   ' }).success).toBe(false);
  });

  it.each([
    ['status', 'RESOLVIDA'],
    ['prioridade', 'ALTA'],
    ['solicitante', '66ba0148295f73a3bbc12301'],
    ['condominioId', '66ba0148295f73a3bbc12399'],
  ])('recusa o campo %s, que a API define sozinha', (campo, valor) => {
    expect(aberturaSchema.safeParse({ ...ABERTURA, [campo]: valor }).success).toBe(false);
  });
});

describe('ocorrenciaIdSchema', () => {
  it('aceita um ObjectId de 24 caracteres hexadecimais', () => {
    expect(ocorrenciaIdSchema.safeParse({ id: '66ba0148295f73a3bbc12303' }).success).toBe(true);
  });

  it.each(['123', '66ba0148295f73a3bbc1230z', '', '../../etc/passwd'])('recusa o id %j', (id) => {
    expect(ocorrenciaIdSchema.safeParse({ id }).success).toBe(false);
  });
});

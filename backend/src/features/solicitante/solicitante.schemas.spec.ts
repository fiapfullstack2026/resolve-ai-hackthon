import { describe, expect, it } from 'vitest';
import { aberturaSchema, minhasOcorrenciasSchema, ocorrenciaIdSchema } from './solicitante.schemas.js';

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

describe('minhasOcorrenciasSchema', () => {
  it('usa page 1 e limit 20 quando a query não informa', () => {
    expect(minhasOcorrenciasSchema.parse({})).toEqual({ page: 1, limit: 20 });
  });

  it('converte page e limit da query string em números', () => {
    expect(minhasOcorrenciasSchema.parse({ page: '3', limit: '5' })).toEqual({ page: 3, limit: 5 });
  });

  it.each([
    ['page zero', { page: '0' }],
    ['page negativa', { page: '-1' }],
    ['page fracionária', { page: '1.5' }],
    ['page não numérica', { page: 'abc' }],
    ['page vazia', { page: '' }],
    ['page repetida', { page: ['1', '2'] }],
    ['limit zero', { limit: '0' }],
    ['limit fracionário', { limit: '2.5' }],
    ['limit não numérico', { limit: 'tudo' }],
  ])('recusa %s', (_caso, query) => {
    expect(minhasOcorrenciasSchema.safeParse(query).success).toBe(false);
  });

  it.each([
    ['status', 'ABERTA'],
    ['solicitante', '66ba0148295f73a3bbc12301'],
  ])('recusa o parâmetro %s, que o contrato não prevê nesta rota', (parametro, valor) => {
    expect(minhasOcorrenciasSchema.safeParse({ [parametro]: valor }).success).toBe(false);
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

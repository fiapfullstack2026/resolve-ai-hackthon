import { describe, expect, it } from 'vitest';
import { decidirAcesso, extrairBearer } from './auth.js';

describe('extrairBearer', () => {
  it('lê o token do esquema Bearer, sem diferenciar maiúsculas', () => {
    expect(extrairBearer('Bearer abc.def')).toBe('abc.def');
    expect(extrairBearer('bearer abc.def')).toBe('abc.def');
  });

  it.each([undefined, '', 'Bearer', 'Bearer ', 'Basic abc', 'abc.def', 'Bearer a b'])('retorna null para %j', (cabecalho) => {
    expect(extrairBearer(cabecalho)).toBeNull();
  });
});

describe('decidirAcesso', () => {
  it('libera o perfil permitido', () => {
    expect(decidirAcesso('GESTOR', ['GESTOR'])).toBeNull();
    expect(decidirAcesso('SOLICITANTE', ['SOLICITANTE', 'GESTOR'])).toBeNull();
  });

  it('responde 403 ACESSO_NEGADO para perfil fora da lista', () => {
    expect(decidirAcesso('SOLICITANTE', ['GESTOR'])).toMatchObject({ status: 403, codigo: 'ACESSO_NEGADO' });
    expect(decidirAcesso('GESTOR', ['SOLICITANTE'])).toMatchObject({ status: 403, codigo: 'ACESSO_NEGADO' });
  });

  it('responde 401 NAO_AUTENTICADO sem usuário autenticado', () => {
    expect(decidirAcesso(undefined, ['GESTOR'])).toMatchObject({ status: 401, codigo: 'NAO_AUTENTICADO' });
  });
});

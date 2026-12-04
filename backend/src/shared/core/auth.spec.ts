import { describe, expect, it } from 'vitest';
import { Types } from 'mongoose';
import { condominiosPermitidos, decidirAcesso, extrairBearer, sessaoRevogadaPelaTrocaDeSenha } from './auth.js';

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

describe('condominiosPermitidos', () => {
  const a = new Types.ObjectId();
  const b = new Types.ObjectId();

  it('solicitante: só o próprio condomínio, populado ou não', () => {
    expect(condominiosPermitidos({ perfil: 'SOLICITANTE', condominioId: a })).toEqual([a]);
    expect(condominiosPermitidos({ perfil: 'SOLICITANTE', condominioId: { _id: a, nome: 'Aurora' } as never })).toEqual([a]);
  });

  it('gestor: todos os condomínios vinculados', () => {
    expect(condominiosPermitidos({ perfil: 'GESTOR', condominios: [a, b] })).toEqual([a, b]);
  });

  it('sem vínculo, a lista é vazia (a consulta não encontra nada)', () => {
    expect(condominiosPermitidos({ perfil: 'SOLICITANTE' })).toEqual([]);
    expect(condominiosPermitidos({ perfil: 'GESTOR' })).toEqual([]);
  });

  it('ignora vínculos do outro perfil', () => {
    expect(condominiosPermitidos({ perfil: 'SOLICITANTE', condominios: [b] })).toEqual([]);
    expect(condominiosPermitidos({ perfil: 'GESTOR', condominioId: a })).toEqual([]);
  });
});

describe('sessaoRevogadaPelaTrocaDeSenha', () => {
  const troca = new Date('2026-12-04T12:00:30.500Z');
  const emSegundos = (data: Date) => Math.floor(data.getTime() / 1000);

  it('nunca revoga quando a senha não foi trocada', () => {
    expect(sessaoRevogadaPelaTrocaDeSenha(1, undefined)).toBe(false);
    expect(sessaoRevogadaPelaTrocaDeSenha(undefined, undefined)).toBe(false);
  });

  it('revoga o token emitido antes da troca', () => {
    expect(sessaoRevogadaPelaTrocaDeSenha(emSegundos(troca) - 1, troca)).toBe(true);
  });

  it('mantém o token emitido no mesmo segundo da troca ou depois (login logo após redefinir)', () => {
    expect(sessaoRevogadaPelaTrocaDeSenha(emSegundos(troca), troca)).toBe(false);
    expect(sessaoRevogadaPelaTrocaDeSenha(emSegundos(troca) + 60, troca)).toBe(false);
  });

  it('revoga token sem instante de emissão quando houve troca', () => {
    expect(sessaoRevogadaPelaTrocaDeSenha(undefined, troca)).toBe(true);
  });
});

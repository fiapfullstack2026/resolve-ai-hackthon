import { beforeEach, describe, expect, it } from 'vitest';
import { areaDoPerfil } from './area-do-perfil';
import type { Sessao } from './identidade.api';
import { lerSessao, limparSessao, salvarSessao } from './sessao';

const sessao: Sessao = {
  token: 'token-de-teste',
  usuario: {
    id: '66ba0148295f73a3bbc12301', nome: 'Ana', email: 'ana@example.com', perfil: 'SOLICITANTE',
    createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
  },
};

describe('sessao', () => {
  beforeEach(() => localStorage.clear());

  it('guarda, lê e limpa a sessão', () => {
    expect(lerSessao()).toBeNull();
    salvarSessao(sessao);
    expect(lerSessao()).toEqual(sessao);
    limparSessao();
    expect(lerSessao()).toBeNull();
  });

  it('ignora conteúdo corrompido ou incompleto', () => {
    localStorage.setItem('resolve-ai.sessao', '{não é json');
    expect(lerSessao()).toBeNull();
    localStorage.setItem('resolve-ai.sessao', JSON.stringify({ token: 'x' }));
    expect(lerSessao()).toBeNull();
  });
});

describe('areaDoPerfil', () => {
  it('leva cada perfil à sua área', () => {
    expect(areaDoPerfil('SOLICITANTE')).toBe('/solicitante');
    expect(areaDoPerfil('GESTOR')).toBe('/gestor');
  });
});

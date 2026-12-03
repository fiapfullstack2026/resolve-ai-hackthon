import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpError } from '../../shared/core/http-errors.js';
import { BCRYPT_CUSTO, cadastrarSolicitante } from './identidade.service.js';

const { hash, criarUsuario } = vi.hoisted(() => ({ hash: vi.fn(), criarUsuario: vi.fn() }));

vi.mock('bcrypt', () => ({ default: { hash } }));
vi.mock('./user.repository.js', () => ({ criarUsuario }));

const entrada = {
  nome: 'Ana Silva', email: 'ana@example.com', bloco: 'B', apartamento: '204', senha: 'senha-segura',
};

describe('cadastrarSolicitante', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    hash.mockResolvedValue('hash-gerado');
  });

  it('grava o hash da senha e cria sempre uma conta SOLICITANTE', async () => {
    const usuario = { id: '1' };
    criarUsuario.mockResolvedValue(usuario);

    await expect(cadastrarSolicitante(entrada)).resolves.toBe(usuario);
    expect(hash).toHaveBeenCalledWith('senha-segura', BCRYPT_CUSTO);
    expect(criarUsuario).toHaveBeenCalledWith({
      nome: 'Ana Silva', email: 'ana@example.com', bloco: 'B', apartamento: '204',
      senhaHash: 'hash-gerado', perfil: 'SOLICITANTE',
    });
    expect(JSON.stringify(criarUsuario.mock.calls)).not.toContain('senha-segura');
  });

  it('converte e-mail duplicado em conflito 409', async () => {
    criarUsuario.mockRejectedValue(Object.assign(new Error('E11000'), { code: 11000 }));

    const erro = await cadastrarSolicitante(entrada).catch((error: unknown) => error);
    expect(erro).toBeInstanceOf(HttpError);
    expect(erro).toMatchObject({ status: 409, codigo: 'CONFLITO' });
  });

  it('propaga outros erros de persistência', async () => {
    const falha = new Error('conexão perdida');
    criarUsuario.mockRejectedValue(falha);

    await expect(cadastrarSolicitante(entrada)).rejects.toBe(falha);
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BCRYPT_CUSTO } from './identidade.service.js';
import { provisionarGestor } from './provisionar-gestor.js';

const { hash, buscarUsuarioPorEmail, criarGestorSeAusente } = vi.hoisted(() => ({
  hash: vi.fn(), buscarUsuarioPorEmail: vi.fn(), criarGestorSeAusente: vi.fn(),
}));

vi.mock('bcrypt', () => ({ default: { hash } }));
vi.mock('./user.repository.js', () => ({ buscarUsuarioPorEmail, criarGestorSeAusente }));

const conta = { nome: 'Gabriel Gestor', email: 'gestor@example.com', senha: 'senha-do-gestor' };

describe('provisionarGestor', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    hash.mockResolvedValue('hash-gerado');
  });

  it('cria a conta GESTOR com o hash da senha, nunca a senha', async () => {
    buscarUsuarioPorEmail.mockResolvedValue(null);
    criarGestorSeAusente.mockResolvedValue(true);

    await expect(provisionarGestor(conta)).resolves.toBe('criada');
    expect(hash).toHaveBeenCalledWith('senha-do-gestor', BCRYPT_CUSTO);
    expect(criarGestorSeAusente).toHaveBeenCalledWith({ nome: 'Gabriel Gestor', email: 'gestor@example.com', senhaHash: 'hash-gerado' });
    expect(JSON.stringify(criarGestorSeAusente.mock.calls)).not.toContain('senha-do-gestor');
  });

  it('preserva a conta GESTOR existente sem recalcular o hash nem gravar', async () => {
    buscarUsuarioPorEmail.mockResolvedValue({ perfil: 'GESTOR' });

    await expect(provisionarGestor(conta)).resolves.toBe('preservada');
    expect(hash).not.toHaveBeenCalled();
    expect(criarGestorSeAusente).not.toHaveBeenCalled();
  });

  it('preserva e sinaliza quando o e-mail é de uma conta que não é GESTOR', async () => {
    buscarUsuarioPorEmail.mockResolvedValue({ perfil: 'SOLICITANTE' });

    await expect(provisionarGestor(conta)).resolves.toBe('preservada-sem-perfil-gestor');
    expect(criarGestorSeAusente).not.toHaveBeenCalled();
  });

  it('trata a corrida: outra execução criou a conta entre a consulta e o upsert', async () => {
    buscarUsuarioPorEmail.mockResolvedValueOnce(null).mockResolvedValueOnce({ perfil: 'GESTOR' });
    criarGestorSeAusente.mockResolvedValue(false);

    await expect(provisionarGestor(conta)).resolves.toBe('preservada');
  });

  it('propaga falhas do repositório', async () => {
    buscarUsuarioPorEmail.mockResolvedValue(null);
    criarGestorSeAusente.mockRejectedValue(new Error('falha'));

    await expect(provisionarGestor(conta)).rejects.toThrow('falha');
  });
});

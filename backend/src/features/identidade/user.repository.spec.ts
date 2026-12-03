import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buscarCredenciaisPorEmail, buscarUsuarioPorEmail } from './user.repository.js';

const { findOne } = vi.hoisted(() => ({ findOne: vi.fn() }));

vi.mock('./user.model.js', () => ({
  User: { findOne },
}));

describe('buscarUsuarioPorEmail', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('normaliza o e-mail e retorna o resultado do model sem acessar o banco', async () => {
    const usuario = { email: 'ana@example.com', perfil: 'SOLICITANTE' };
    const exec = vi.fn().mockResolvedValue(usuario);
    findOne.mockReturnValue({ exec });

    await expect(buscarUsuarioPorEmail(' ANA@EXAMPLE.COM ')).resolves.toEqual(usuario);
    expect(findOne).toHaveBeenCalledWith({ email: 'ana@example.com' });
    expect(exec).toHaveBeenCalledOnce();
  });
});

describe('buscarCredenciaisPorEmail', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('normaliza o e-mail e pede explicitamente o senhaHash, omitido por padrão', async () => {
    const conta = { email: 'ana@example.com', senhaHash: 'hash' };
    const exec = vi.fn().mockResolvedValue(conta);
    const select = vi.fn().mockReturnValue({ exec });
    findOne.mockReturnValue({ select });

    await expect(buscarCredenciaisPorEmail(' ANA@EXAMPLE.COM ')).resolves.toEqual(conta);
    expect(findOne).toHaveBeenCalledWith({ email: 'ana@example.com' });
    expect(select).toHaveBeenCalledWith('+senhaHash');
  });
});

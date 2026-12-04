import { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { acrescentarCondominiosAoGestor, buscarCredenciaisPorEmail, buscarUsuarioPorEmail, criarGestorSeAusente } from './user.repository.js';

const CONDOMINIO = new Types.ObjectId();

const { findOne, updateOne } = vi.hoisted(() => ({ findOne: vi.fn(), updateOne: vi.fn() }));

vi.mock('./user.model.js', () => ({
  User: { findOne, updateOne },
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
    const populate = vi.fn().mockReturnValue({ exec });
    const select = vi.fn().mockReturnValue({ populate });
    findOne.mockReturnValue({ select });

    await expect(buscarCredenciaisPorEmail(' ANA@EXAMPLE.COM ')).resolves.toEqual(conta);
    expect(findOne).toHaveBeenCalledWith({ email: 'ana@example.com' });
    expect(select).toHaveBeenCalledWith('+senhaHash');
    expect(populate).toHaveBeenCalledOnce();
  });
});

describe('criarGestorSeAusente', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('faz upsert com $setOnInsert, perfil GESTOR e sem alterar conta existente', async () => {
    updateOne.mockResolvedValue({ upsertedCount: 1 });

    await expect(criarGestorSeAusente({ nome: 'G', email: 'g@example.com', senhaHash: 'h', condominios: [CONDOMINIO] })).resolves.toBe(true);
    const [filtro, atualizacao, opcoes] = updateOne.mock.calls[0];
    expect(filtro).toEqual({ email: 'g@example.com' });
    expect(Object.keys(atualizacao)).toEqual(['$setOnInsert']);
    expect(atualizacao.$setOnInsert).toMatchObject({ nome: 'G', email: 'g@example.com', senhaHash: 'h', perfil: 'GESTOR', condominios: [CONDOMINIO] });
    expect(opcoes).toMatchObject({ upsert: true, timestamps: false });
  });

  it('retorna false quando a conta já existia', async () => {
    updateOne.mockResolvedValue({ upsertedCount: 0 });

    await expect(criarGestorSeAusente({ nome: 'G', email: 'g@example.com', senhaHash: 'h', condominios: [CONDOMINIO] })).resolves.toBe(false);
  });
});

describe('acrescentarCondominiosAoGestor', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('só acrescenta ($addToSet) a um GESTOR, sem remover vínculos nem tocar em nome e senha', async () => {
    updateOne.mockResolvedValue({ modifiedCount: 1 });

    await expect(acrescentarCondominiosAoGestor('g@example.com', [CONDOMINIO])).resolves.toBe(true);
    const [filtro, atualizacao] = updateOne.mock.calls[0];
    expect(filtro).toEqual({ email: 'g@example.com', perfil: 'GESTOR' });
    expect(atualizacao).toEqual({ $addToSet: { condominios: { $each: [CONDOMINIO] } } });
  });

  it('retorna false quando todos os vínculos já existiam', async () => {
    updateOne.mockResolvedValue({ modifiedCount: 0 });

    await expect(acrescentarCondominiosAoGestor('g@example.com', [CONDOMINIO])).resolves.toBe(false);
  });
});

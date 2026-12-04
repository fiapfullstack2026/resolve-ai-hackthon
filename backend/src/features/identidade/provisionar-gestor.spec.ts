import { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BCRYPT_CUSTO } from './identidade.service.js';
import { CondominioInexistenteError, provisionarGestor } from './provisionar-gestor.js';

const { hash, buscarUsuarioPorEmail, criarGestorSeAusente, acrescentarCondominiosAoGestor, buscarCondominiosPorNomes } = vi.hoisted(() => ({
  hash: vi.fn(), buscarUsuarioPorEmail: vi.fn(), criarGestorSeAusente: vi.fn(),
  acrescentarCondominiosAoGestor: vi.fn(), buscarCondominiosPorNomes: vi.fn(),
}));

vi.mock('bcrypt', () => ({ default: { hash } }));
vi.mock('./user.repository.js', () => ({ buscarUsuarioPorEmail, criarGestorSeAusente, acrescentarCondominiosAoGestor }));
vi.mock('./condominio.repository.js', () => ({ buscarCondominiosPorNomes }));

const aurora = { _id: new Types.ObjectId(), nome: 'Aurora' };
const bela = { _id: new Types.ObjectId(), nome: 'Bela Vista' };
const conta = { nome: 'Gabriel Gestor', email: 'gestor@example.com', senha: 'senha-do-gestor', condominios: ['Aurora', 'Bela Vista'] };

describe('provisionarGestor', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    hash.mockResolvedValue('hash-gerado');
    buscarCondominiosPorNomes.mockResolvedValue([aurora, bela]);
  });

  it('cria a conta GESTOR vinculada a 1 ou mais condomínios, com o hash da senha, nunca a senha', async () => {
    buscarUsuarioPorEmail.mockResolvedValue(null);
    criarGestorSeAusente.mockResolvedValue(true);

    await expect(provisionarGestor(conta)).resolves.toBe('criada');
    expect(hash).toHaveBeenCalledWith('senha-do-gestor', BCRYPT_CUSTO);
    expect(criarGestorSeAusente).toHaveBeenCalledWith({
      nome: 'Gabriel Gestor', email: 'gestor@example.com', senhaHash: 'hash-gerado', condominios: [aurora._id, bela._id],
    });
    expect(JSON.stringify(criarGestorSeAusente.mock.calls)).not.toContain('senha-do-gestor');
  });

  it('aceita gestor com um único condomínio', async () => {
    buscarCondominiosPorNomes.mockResolvedValue([aurora]);
    buscarUsuarioPorEmail.mockResolvedValue(null);
    criarGestorSeAusente.mockResolvedValue(true);

    await provisionarGestor({ ...conta, condominios: ['Aurora'] });

    expect(criarGestorSeAusente).toHaveBeenCalledWith(expect.objectContaining({ condominios: [aurora._id] }));
  });

  it('falha, sem criar nem calcular hash, quando algum condomínio não existe', async () => {
    buscarCondominiosPorNomes.mockResolvedValue([aurora]);

    const erro = await provisionarGestor(conta).catch((error: unknown) => error);
    expect(erro).toBeInstanceOf(CondominioInexistenteError);
    expect((erro as CondominioInexistenteError).nomes).toEqual(['Bela Vista']);
    expect(hash).not.toHaveBeenCalled();
    expect(criarGestorSeAusente).not.toHaveBeenCalled();
  });

  it('com gestor existente, só acrescenta os condomínios novos, sem recalcular o hash nem recriar', async () => {
    buscarUsuarioPorEmail.mockResolvedValue({ perfil: 'GESTOR' });
    acrescentarCondominiosAoGestor.mockResolvedValue(true);

    await expect(provisionarGestor(conta)).resolves.toBe('vinculos-acrescentados');
    expect(acrescentarCondominiosAoGestor).toHaveBeenCalledWith('gestor@example.com', [aurora._id, bela._id]);
    expect(hash).not.toHaveBeenCalled();
    expect(criarGestorSeAusente).not.toHaveBeenCalled();
  });

  it('preserva o gestor que já tem todos os condomínios', async () => {
    buscarUsuarioPorEmail.mockResolvedValue({ perfil: 'GESTOR' });
    acrescentarCondominiosAoGestor.mockResolvedValue(false);

    await expect(provisionarGestor(conta)).resolves.toBe('preservada');
  });

  it('não promove nem vincula uma conta que não é GESTOR', async () => {
    buscarUsuarioPorEmail.mockResolvedValue({ perfil: 'SOLICITANTE' });

    await expect(provisionarGestor(conta)).resolves.toBe('preservada-sem-perfil-gestor');
    expect(acrescentarCondominiosAoGestor).not.toHaveBeenCalled();
    expect(criarGestorSeAusente).not.toHaveBeenCalled();
  });

  it('trata a corrida: outra execução criou a conta entre a consulta e o upsert', async () => {
    buscarUsuarioPorEmail.mockResolvedValueOnce(null).mockResolvedValueOnce({ perfil: 'GESTOR' });
    criarGestorSeAusente.mockResolvedValue(false);
    acrescentarCondominiosAoGestor.mockResolvedValue(false);

    await expect(provisionarGestor(conta)).resolves.toBe('preservada');
  });

  it('propaga falhas do repositório', async () => {
    buscarUsuarioPorEmail.mockResolvedValue(null);
    criarGestorSeAusente.mockRejectedValue(new Error('falha'));

    await expect(provisionarGestor(conta)).rejects.toThrow('falha');
  });
});

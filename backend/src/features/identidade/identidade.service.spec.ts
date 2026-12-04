import jwt from 'jsonwebtoken';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpError } from '../../shared/core/http-errors.js';
import { hashConvite } from './convite.js';
import { autenticar, BCRYPT_CUSTO, cadastrarSolicitante, ConviteInvalidoError } from './identidade.service.js';

const { hash, compare, criarUsuario, buscarCredenciaisPorEmail, buscarCondominioPorConvite } = vi.hoisted(() => ({
  hash: vi.fn(), compare: vi.fn(), criarUsuario: vi.fn(), buscarCredenciaisPorEmail: vi.fn(), buscarCondominioPorConvite: vi.fn(),
}));

vi.mock('bcrypt', () => ({ default: { hash, compare } }));
vi.mock('./user.repository.js', () => ({ criarUsuario, buscarCredenciaisPorEmail }));
vi.mock('./condominio.repository.js', () => ({ buscarCondominioPorConvite }));

const entrada = {
  nome: 'Ana Silva', email: 'ana@example.com', codigoConvite: 'convite-valido', bloco: 'B', apartamento: '204', senha: 'senha-segura',
};
const condominio = { _id: 'id-do-condominio', nome: 'Residencial Aurora' };

describe('cadastrarSolicitante', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    hash.mockResolvedValue('hash-gerado');
    buscarCondominioPorConvite.mockResolvedValue(condominio);
  });

  it('grava o hash da senha e cria sempre uma conta SOLICITANTE', async () => {
    const usuario = { id: '1' };
    criarUsuario.mockResolvedValue(usuario);

    await expect(cadastrarSolicitante(entrada)).resolves.toBe(usuario);
    expect(hash).toHaveBeenCalledWith('senha-segura', BCRYPT_CUSTO);
    expect(criarUsuario).toHaveBeenCalledWith({
      nome: 'Ana Silva', email: 'ana@example.com', condominioId: 'id-do-condominio', bloco: 'B', apartamento: '204',
      senhaHash: 'hash-gerado', perfil: 'SOLICITANTE',
    });
    expect(JSON.stringify(criarUsuario.mock.calls)).not.toContain('senha-segura');
  });

  it('vincula o solicitante ao condomínio do convite, consultado pelo hash e não pelo código', async () => {
    criarUsuario.mockResolvedValue({ id: '1' });

    await cadastrarSolicitante(entrada);

    expect(buscarCondominioPorConvite).toHaveBeenCalledWith(hashConvite('convite-valido'));
    expect(JSON.stringify(buscarCondominioPorConvite.mock.calls)).not.toContain('convite-valido');
  });

  it('rejeita convite desconhecido ou rotacionado com 400 genérico, sem calcular o bcrypt nem gravar', async () => {
    buscarCondominioPorConvite.mockResolvedValue(null);

    const erro = await cadastrarSolicitante(entrada).catch((error: unknown) => error);
    expect(erro).toBeInstanceOf(HttpError);
    expect(erro).toBeInstanceOf(ConviteInvalidoError);
    expect(erro).toMatchObject({ status: 400, codigo: 'ENTRADA_INVALIDA', mensagem: 'Confira os dados enviados.' });
    expect(hash).not.toHaveBeenCalled();
    expect(criarUsuario).not.toHaveBeenCalled();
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

describe('autenticar', () => {
  const config = { jwtSecret: 'segredo-de-teste-com-pelo-menos-32-caracteres', jwtExpiresIn: '1h' };
  const credenciais = { email: 'ana@example.com', senha: 'senha-segura' };
  const conta = (perfil: 'SOLICITANTE' | 'GESTOR') => ({ id: '66ba0148295f73a3bbc12301', perfil, senhaHash: 'hash-salvo' });

  beforeEach(() => {
    vi.resetAllMocks();
  });

  it.each(['SOLICITANTE', 'GESTOR'] as const)('emite a sessão de uma conta %s com senha correta', async (perfil) => {
    const usuario = conta(perfil);
    buscarCredenciaisPorEmail.mockResolvedValue(usuario);
    compare.mockResolvedValue(true);

    const sessao = await autenticar(credenciais, config);

    expect(buscarCredenciaisPorEmail).toHaveBeenCalledWith('ana@example.com');
    expect(compare).toHaveBeenCalledWith('senha-segura', 'hash-salvo');
    expect(sessao.usuario).toBe(usuario);
    expect(jwt.verify(sessao.token, config.jwtSecret, { algorithms: ['HS256'] }))
      .toMatchObject({ sub: usuario.id, perfil });
  });

  it('recusa a senha incorreta com 401 NAO_AUTENTICADO', async () => {
    buscarCredenciaisPorEmail.mockResolvedValue(conta('SOLICITANTE'));
    compare.mockResolvedValue(false);

    const erro = await autenticar(credenciais, config).catch((error: unknown) => error);

    expect(erro).toBeInstanceOf(HttpError);
    expect(erro).toMatchObject({ status: 401, codigo: 'NAO_AUTENTICADO', mensagem: 'Credenciais ou token inválidos.' });
  });

  it('dá a mesma resposta para e-mail inexistente e ainda compara contra um hash descartável', async () => {
    buscarCredenciaisPorEmail.mockResolvedValue(null);
    compare.mockResolvedValue(false);
    const inexistente = await autenticar(credenciais, config).catch((error: unknown) => error);

    buscarCredenciaisPorEmail.mockResolvedValue(conta('SOLICITANTE'));
    const incorreta = await autenticar(credenciais, config).catch((error: unknown) => error);

    expect(inexistente).toMatchObject({ status: 401, codigo: 'NAO_AUTENTICADO' });
    expect(inexistente).toEqual(incorreta);
    expect(compare).toHaveBeenNthCalledWith(1, 'senha-segura', expect.stringMatching(/^\$2[aby]\$12\$/));
  });

  it('nunca autentica uma conta sem hash, mesmo que a comparação passe', async () => {
    buscarCredenciaisPorEmail.mockResolvedValue({ ...conta('SOLICITANTE'), senhaHash: undefined });
    compare.mockResolvedValue(true);

    await expect(autenticar(credenciais, config)).rejects.toMatchObject({ status: 401 });
  });

  it('propaga falhas de persistência sem convertê-las em 401', async () => {
    const falha = new Error('conexão perdida');
    buscarCredenciaisPorEmail.mockRejectedValue(falha);

    await expect(autenticar(credenciais, config)).rejects.toBe(falha);
  });
});

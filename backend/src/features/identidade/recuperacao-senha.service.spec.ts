import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpError } from '../../shared/core/http-errors.js';
import { hashTokenDeRedefinicao } from './redefinicao-senha.js';
import { type ConfigRecuperacao, redefinirSenha, solicitarRedefinicaoDeSenha } from './identidade.service.js';

const mocks = vi.hoisted(() => ({
  hash: vi.fn(),
  buscarUsuarioPorEmail: vi.fn(),
  atualizarSenha: vi.fn(),
  substituirTokenDoUsuario: vi.fn(),
  consumirToken: vi.fn(),
  removerTokensDoUsuario: vi.fn(),
}));

vi.mock('bcrypt', () => ({ default: { hash: mocks.hash, compare: vi.fn() } }));
vi.mock('./user.repository.js', () => ({
  buscarUsuarioPorEmail: mocks.buscarUsuarioPorEmail, atualizarSenha: mocks.atualizarSenha,
  criarUsuario: vi.fn(), buscarCredenciaisPorEmail: vi.fn(),
}));
vi.mock('./condominio.repository.js', () => ({ buscarCondominioPorConvite: vi.fn() }));
vi.mock('./redefinicao-senha.repository.js', () => ({
  substituirTokenDoUsuario: mocks.substituirTokenDoUsuario,
  consumirToken: mocks.consumirToken,
  removerTokensDoUsuario: mocks.removerTokensDoUsuario,
}));

const AGORA = new Date('2026-12-04T12:00:00.000Z');
const agora = () => AGORA;
const enviar = vi.fn();
const config: ConfigRecuperacao = { enviador: { enviar }, urlBase: 'https://app.example.com', validadeMinutos: 30 };
const usuario = { _id: 'id-da-ana', nome: 'Ana Silva', email: 'ana@example.com' };

beforeEach(() => {
  Object.values(mocks).forEach((mock) => mock.mockReset());
  enviar.mockReset();
});

describe('solicitarRedefinicaoDeSenha', () => {
  it('conta existente: grava só o hash do token, com validade, e envia o link por e-mail', async () => {
    mocks.buscarUsuarioPorEmail.mockResolvedValue(usuario);

    await solicitarRedefinicaoDeSenha('ana@example.com', config, agora);

    const [usuarioId, tokenHash, expiraEm] = mocks.substituirTokenDoUsuario.mock.calls[0];
    expect(usuarioId).toBe('id-da-ana');
    expect(expiraEm).toEqual(new Date('2026-12-04T12:30:00.000Z'));
    const mensagem = enviar.mock.calls[0][0];
    expect(mensagem).toMatchObject({ para: 'ana@example.com', assunto: 'Redefinir sua senha no Resolve Aí' });
    const token = /#token=([\w-]+)/.exec(mensagem.texto)?.[1] ?? '';
    expect(token).toHaveLength(43);
    expect(mensagem.texto).toContain('https://app.example.com/redefinir-senha#token=');
    expect(tokenHash).toBe(hashTokenDeRedefinicao(token));
    expect(JSON.stringify(mocks.substituirTokenDoUsuario.mock.calls)).not.toContain(token);
  });

  it('conta inexistente: não grava token nem envia e-mail, e não falha', async () => {
    mocks.buscarUsuarioPorEmail.mockResolvedValue(null);

    await expect(solicitarRedefinicaoDeSenha('ninguem@example.com', config, agora)).resolves.toBeUndefined();

    expect(mocks.substituirTokenDoUsuario).not.toHaveBeenCalled();
    expect(enviar).not.toHaveBeenCalled();
  });

  it('propaga a falha de envio para a rota registrar sem detalhes', async () => {
    mocks.buscarUsuarioPorEmail.mockResolvedValue(usuario);
    enviar.mockRejectedValue(new Error('SMTP fora do ar'));

    await expect(solicitarRedefinicaoDeSenha('ana@example.com', config, agora)).rejects.toThrow('SMTP fora do ar');
  });
});

describe('redefinirSenha', () => {
  it('token válido: consome pelo hash, grava o novo hash bcrypt e a data da troca, e limpa os outros links', async () => {
    mocks.consumirToken.mockResolvedValue('id-da-ana');
    mocks.hash.mockResolvedValue('hash-novo');
    mocks.atualizarSenha.mockResolvedValue(true);

    await redefinirSenha({ token: 'token-do-email', senha: 'nova-senha-123' }, agora);

    expect(mocks.consumirToken).toHaveBeenCalledWith(hashTokenDeRedefinicao('token-do-email'), AGORA);
    expect(mocks.hash).toHaveBeenCalledWith('nova-senha-123', 12);
    expect(mocks.atualizarSenha).toHaveBeenCalledWith('id-da-ana', 'hash-novo', AGORA);
    expect(mocks.removerTokensDoUsuario).toHaveBeenCalledWith('id-da-ana');
  });

  it('token inexistente, expirado ou já usado: 400 genérico, sem bcrypt nem gravação', async () => {
    mocks.consumirToken.mockResolvedValue(null);

    const erro = await redefinirSenha({ token: 'ruim', senha: 'nova-senha-123' }, agora).catch((e: unknown) => e);

    expect(erro).toBeInstanceOf(HttpError);
    expect(erro).toMatchObject({ status: 400, codigo: 'ENTRADA_INVALIDA', mensagem: 'Confira os dados enviados.' });
    expect(mocks.hash).not.toHaveBeenCalled();
    expect(mocks.atualizarSenha).not.toHaveBeenCalled();
  });

  it('conta removida depois do pedido: 400 genérico', async () => {
    mocks.consumirToken.mockResolvedValue('id-da-ana');
    mocks.hash.mockResolvedValue('hash-novo');
    mocks.atualizarSenha.mockResolvedValue(false);

    await expect(redefinirSenha({ token: 't', senha: 'nova-senha-123' }, agora)).rejects.toMatchObject({ status: 400 });
    expect(mocks.removerTokensDoUsuario).not.toHaveBeenCalled();
  });
});

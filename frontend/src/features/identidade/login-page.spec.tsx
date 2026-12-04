import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../shared/core/api';
import type { Sessao, Usuario } from './identidade.api';
import { LoginPage } from './login-page';
import { SessaoProvider } from './sessao-context';
import { lerSessao } from './sessao';

const { entrar } = vi.hoisted(() => ({ entrar: vi.fn() }));
vi.mock('./identidade.api', () => ({ entrar, consultarSessao: vi.fn() }));

const sessaoDe = (perfil: Usuario['perfil']): Sessao => ({
  token: 'token-de-teste',
  usuario: {
    id: '66ba0148295f73a3bbc12301', nome: 'Marina', email: 'marina@example.com', perfil,
    createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
  },
});

function renderizar(estado?: unknown) {
  render(
    <SessaoProvider><MemoryRouter initialEntries={[{ pathname: '/login', state: estado }]}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/esqueci-senha" element={<h1>Tela de recuperação</h1>} />
        <Route path="/cadastro" element={<h1>Tela de cadastro</h1>} />
        <Route path="/solicitante" element={<h1>Área do solicitante</h1>} />
        <Route path="/gestor" element={<h1>Área do gestor</h1>} />
      </Routes>
    </MemoryRouter></SessaoProvider>,
  );
  return userEvent.setup();
}

async function preencher(user: ReturnType<typeof userEvent.setup>, email = 'marina@example.com', senha = 'senha-segura') {
  if (email) await user.type(screen.getByLabelText('E-mail'), email);
  if (senha) await user.type(screen.getByLabelText('Senha'), senha);
}

const enviar = (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByRole('button', { name: 'Entrar' }));

describe('LoginPage', () => {
  beforeEach(() => {
    entrar.mockReset();
    localStorage.clear();
  });

  it('mostra o formulário, a aba Entrar ativa e o caminho para criar conta', () => {
    renderizar();

    expect(screen.getByRole('heading', { name: 'Entrar na plataforma', level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Entrar' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByLabelText('E-mail')).toBeInTheDocument();
    expect(screen.getByLabelText('Senha')).toHaveAttribute('type', 'password');
    expect(screen.getAllByRole('link', { name: 'Criar conta' }).length).toBeGreaterThan(0);
  });

  it('oferece o caminho para recuperar a senha', async () => {
    const user = renderizar();

    await user.click(screen.getByRole('link', { name: 'Esqueci minha senha' }));

    expect(await screen.findByRole('heading', { name: 'Tela de recuperação' })).toBeInTheDocument();
  });

  it('avisa que a senha foi redefinida quando vem da tela de redefinição, e só nesse caso', () => {
    renderizar({ senhaRedefinida: true });
    expect(screen.getByRole('status')).toHaveTextContent('Senha redefinida. Entre com a sua nova senha.');
  });

  it('não mostra o aviso de senha redefinida no acesso normal', () => {
    renderizar();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('valida os campos antes de chamar a API', async () => {
    const user = renderizar();

    await enviar(user);

    expect(screen.getByLabelText('E-mail')).toHaveAccessibleDescription('Informe seu e-mail.');
    expect(screen.getByLabelText('E-mail')).toBeInvalid();
    expect(screen.getByLabelText('Senha')).toHaveAccessibleDescription('Informe sua senha.');
    expect(entrar).not.toHaveBeenCalled();
  });

  it.each([
    ['SOLICITANTE', 'Área do solicitante'],
    ['GESTOR', 'Área do gestor'],
  ] as const)('guarda a sessão e leva o perfil %s à sua área', async (perfil, titulo) => {
    entrar.mockResolvedValue(sessaoDe(perfil));
    const user = renderizar();

    await preencher(user, ' Marina@Example.com ');
    await enviar(user);

    expect(await screen.findByRole('heading', { name: titulo })).toBeInTheDocument();
    expect(entrar).toHaveBeenCalledWith({ email: 'marina@example.com', senha: 'senha-segura' });
    expect(lerSessao()).toEqual(sessaoDe(perfil));
  });

  it.each([401, 400])('mostra a mesma mensagem de credenciais incorretas para %s e não guarda sessão', async (status) => {
    entrar.mockRejectedValue(new ApiError(status, 'NAO_AUTENTICADO', 'Credenciais ou token inválidos.'));
    const user = renderizar();

    await preencher(user);
    await enviar(user);

    expect(await screen.findByRole('alert')).toHaveTextContent('E-mail ou senha incorretos.');
    expect(screen.getByLabelText('E-mail')).toHaveValue('marina@example.com');
    expect(lerSessao()).toBeNull();
  });

  it('mostra falha de conexão sem confundir com credenciais incorretas', async () => {
    entrar.mockRejectedValue(new ApiError(0, 'SEM_CONEXAO', 'Não foi possível falar com o servidor. Tente novamente.'));
    const user = renderizar();

    await preencher(user);
    await enviar(user);

    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível falar com o servidor.');
  });

  it('desabilita o botão enquanto envia', async () => {
    let concluir: (sessao: Sessao) => void = () => undefined;
    entrar.mockReturnValue(new Promise<Sessao>((resolve) => { concluir = resolve; }));
    const user = renderizar();

    await preencher(user);
    await enviar(user);

    const botao = await screen.findByRole('button', { name: 'Entrando…' });
    expect(botao).toBeDisabled();
    concluir(sessaoDe('SOLICITANTE'));
    expect(await screen.findByRole('heading', { name: 'Área do solicitante' })).toBeInTheDocument();
  });

  describe('limite de tentativas', () => {
    afterEach(() => { vi.useRealTimers(); });

    it('mostra o aviso, desabilita o envio e conta o tempo de espera no botão', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      entrar.mockRejectedValue(new ApiError(429, 'LIMITE_EXCEDIDO', 'Muitas tentativas.', 125));
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      renderizar();

      await preencher(user);
      await enviar(user);

      expect(await screen.findByRole('alert')).toHaveTextContent('Muitas tentativas.');
      const botao = screen.getByRole('button', { name: /^Aguarde 2 min/ });
      expect(botao).toBeDisabled();
      expect(screen.getByLabelText('E-mail')).toHaveValue('marina@example.com');
      expect(screen.queryByText('E-mail ou senha incorretos.')).not.toBeInTheDocument();
      expect(lerSessao()).toBeNull();
    });

    it('libera o envio quando o tempo acaba e some o aviso', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      entrar.mockRejectedValue(new ApiError(429, 'LIMITE_EXCEDIDO', 'Muitas tentativas.', 2));
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      renderizar();
      await preencher(user);
      await enviar(user);
      expect(await screen.findByRole('alert')).toBeInTheDocument();

      await act(async () => { await vi.advanceTimersByTimeAsync(2500); });

      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Entrar' })).toBeEnabled();
    });
  });
});

import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../shared/core/api';
import { RedefinirSenhaPage } from './redefinir-senha-page';

const { redefinirSenha } = vi.hoisted(() => ({ redefinirSenha: vi.fn() }));
vi.mock('./identidade.api', () => ({ redefinirSenha }));

function LoginFalso() {
  const state = useLocation().state as { senhaRedefinida?: boolean } | null;
  return <h1>Tela de login {state?.senhaRedefinida ? '(senha redefinida)' : ''}</h1>;
}

function Localizacao() {
  const { pathname, hash } = useLocation();
  return <output aria-label="localização">{pathname}{hash}</output>;
}

function renderizar(entrada = '/redefinir-senha#token=token-do-email') {
  render(
    <MemoryRouter initialEntries={[entrada]}>
      <Localizacao />
      <Routes>
        <Route path="/redefinir-senha" element={<RedefinirSenhaPage />} />
        <Route path="/esqueci-senha" element={<h1>Tela de pedido</h1>} />
        <Route path="/login" element={<LoginFalso />} />
      </Routes>
    </MemoryRouter>,
  );
  return userEvent.setup();
}

async function preencher(user: ReturnType<typeof userEvent.setup>, senha = 'nova-senha-123', confirmar = senha) {
  await user.type(screen.getByLabelText('Nova senha'), senha);
  await user.type(screen.getByLabelText('Confirmar nova senha'), confirmar);
}

const enviar = (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByRole('button', { name: 'Redefinir senha' }));

describe('RedefinirSenhaPage', () => {
  beforeEach(() => { redefinirSenha.mockReset(); });
  afterEach(() => { vi.useRealTimers(); });

  it('mostra o formulário e tira o token da barra de endereço', async () => {
    renderizar();

    expect(screen.getByRole('heading', { name: 'Escolha uma nova senha', level: 1 })).toBeInTheDocument();
    expect(screen.getByLabelText('Nova senha')).toHaveAccessibleDescription('Mínimo de 8 caracteres');
    expect(await screen.findByLabelText('localização')).toHaveTextContent(/^\/redefinir-senha$/);
  });

  it('valida a senha e a confirmação antes de chamar a API', async () => {
    const user = renderizar();

    await enviar(user);
    expect(screen.getByLabelText('Nova senha')).toHaveAccessibleDescription('A senha deve ter pelo menos 8 caracteres.');
    expect(screen.getByLabelText('Confirmar nova senha')).toHaveAccessibleDescription('Confirme sua nova senha.');

    await preencher(user, 'nova-senha-123', 'outra-senha-123');
    await enviar(user);
    expect(screen.getByLabelText('Confirmar nova senha')).toHaveAccessibleDescription('As senhas não conferem.');
    expect(redefinirSenha).not.toHaveBeenCalled();
  });

  it('envia o token do link com a nova senha e leva ao login com o aviso de sucesso', async () => {
    redefinirSenha.mockResolvedValue(null);
    const user = renderizar();

    await preencher(user);
    await enviar(user);

    expect(redefinirSenha).toHaveBeenCalledWith({ token: 'token-do-email', senha: 'nova-senha-123' });
    expect(await screen.findByRole('heading', { name: 'Tela de login (senha redefinida)' })).toBeInTheDocument();
  });

  it('mostra o estado de link inválido quando a API recusa o token (400)', async () => {
    redefinirSenha.mockRejectedValue(new ApiError(400, 'ENTRADA_INVALIDA', 'Confira os dados enviados.'));
    const user = renderizar();

    await preencher(user);
    await enviar(user);

    const titulo = await screen.findByRole('heading', { name: 'Link inválido ou expirado' });
    expect(titulo).toHaveFocus();
    expect(screen.getByRole('alert')).toHaveTextContent('expirado, já ter sido usado');
    expect(screen.getByRole('link', { name: 'Pedir um novo link' })).toHaveAttribute('href', '/esqueci-senha');
    expect(screen.getByRole('link', { name: 'Voltar para entrar' })).toHaveAttribute('href', '/login');
  });

  it.each([['sem fragmento', '/redefinir-senha'], ['fragmento sem token', '/redefinir-senha#token=']])(
    'abre direto no estado de link inválido %s, sem chamar a API',
    async (_caso, entrada) => {
      renderizar(entrada);

      expect(await screen.findByRole('heading', { name: 'Link inválido ou expirado' })).toBeInTheDocument();
      expect(screen.queryByLabelText('Nova senha')).not.toBeInTheDocument();
      expect(redefinirSenha).not.toHaveBeenCalled();
    },
  );

  it('mostra falha de conexão sem tratar como link inválido e mantém o formulário', async () => {
    redefinirSenha.mockRejectedValue(new ApiError(0, 'SEM_CONEXAO', 'Não foi possível falar com o servidor. Tente novamente.'));
    const user = renderizar();

    await preencher(user);
    await enviar(user);

    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível falar com o servidor.');
    expect(screen.getByLabelText('Nova senha')).toBeInTheDocument();
  });

  it('desabilita o botão enquanto salva', async () => {
    let concluir: (valor: null) => void = () => undefined;
    redefinirSenha.mockReturnValue(new Promise<null>((resolve) => { concluir = resolve; }));
    const user = renderizar();

    await preencher(user);
    await enviar(user);

    expect(await screen.findByRole('button', { name: 'Salvando…' })).toBeDisabled();
    concluir(null);
    expect(await screen.findByRole('heading', { name: /Tela de login/ })).toBeInTheDocument();
  });

  it('no 429, mostra o aviso com a contagem no botão e mantém o token para tentar de novo', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    redefinirSenha.mockRejectedValueOnce(new ApiError(429, 'LIMITE_EXCEDIDO', 'Muitas tentativas.', 2)).mockResolvedValue(null);
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderizar();

    await preencher(user);
    await enviar(user);
    expect(await screen.findByRole('alert')).toHaveTextContent('Muitas tentativas.');
    expect(screen.getByRole('button', { name: /^Aguarde/ })).toBeDisabled();

    await act(async () => { await vi.advanceTimersByTimeAsync(2500); });
    await enviar(user);

    expect(redefinirSenha).toHaveBeenLastCalledWith({ token: 'token-do-email', senha: 'nova-senha-123' });
  });
});

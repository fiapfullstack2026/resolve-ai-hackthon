import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../shared/core/api';
import { EsqueciSenhaPage } from './esqueci-senha-page';

const { pedirRedefinicaoDeSenha } = vi.hoisted(() => ({ pedirRedefinicaoDeSenha: vi.fn() }));
vi.mock('./identidade.api', () => ({ pedirRedefinicaoDeSenha }));

function renderizar() {
  render(
    <MemoryRouter initialEntries={['/esqueci-senha']}>
      <Routes>
        <Route path="/esqueci-senha" element={<EsqueciSenhaPage />} />
        <Route path="/login" element={<h1>Tela de login</h1>} />
      </Routes>
    </MemoryRouter>,
  );
  return userEvent.setup();
}

const enviar = (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByRole('button', { name: 'Enviar link' }));

describe('EsqueciSenhaPage', () => {
  beforeEach(() => { pedirRedefinicaoDeSenha.mockReset(); });
  afterEach(() => { vi.useRealTimers(); });

  it('explica o pedido e oferece o caminho de volta ao login', () => {
    renderizar();

    expect(screen.getByRole('heading', { name: 'Recuperar senha', level: 1 })).toBeInTheDocument();
    expect(screen.getByLabelText('E-mail')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Entrar' })).toHaveAttribute('href', '/login');
  });

  it('valida o e-mail antes de chamar a API', async () => {
    const user = renderizar();

    await enviar(user);
    expect(screen.getByLabelText('E-mail')).toHaveAccessibleDescription('Informe seu e-mail.');

    await user.type(screen.getByLabelText('E-mail'), 'ana');
    await enviar(user);
    expect(screen.getByLabelText('E-mail')).toHaveAccessibleDescription('Informe um e-mail válido.');
    expect(pedirRedefinicaoDeSenha).not.toHaveBeenCalled();
  });

  it('envia o e-mail normalizado e mostra a confirmação neutra, com foco no título', async () => {
    pedirRedefinicaoDeSenha.mockResolvedValue(null);
    const user = renderizar();

    await user.type(screen.getByLabelText('E-mail'), ' Ana@Example.com ');
    await enviar(user);

    expect(pedirRedefinicaoDeSenha).toHaveBeenCalledWith('ana@example.com');
    const titulo = await screen.findByRole('heading', { name: 'Verifique seu e-mail' });
    expect(titulo).toHaveFocus();
    const aviso = screen.getByRole('status');
    expect(aviso).toHaveTextContent('Se existir uma conta com o e-mail ana@example.com');
    expect(aviso).toHaveTextContent('30 minutos');
    expect(screen.getByRole('link', { name: 'Voltar para entrar' })).toHaveAttribute('href', '/login');
  });

  it('mostra falha de conexão e mantém o e-mail digitado', async () => {
    pedirRedefinicaoDeSenha.mockRejectedValue(new ApiError(0, 'SEM_CONEXAO', 'Não foi possível falar com o servidor. Tente novamente.'));
    const user = renderizar();

    await user.type(screen.getByLabelText('E-mail'), 'ana@example.com');
    await enviar(user);

    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível falar com o servidor.');
    expect(screen.getByLabelText('E-mail')).toHaveValue('ana@example.com');
  });

  it('desabilita o botão enquanto envia', async () => {
    let concluir: (valor: null) => void = () => undefined;
    pedirRedefinicaoDeSenha.mockReturnValue(new Promise<null>((resolve) => { concluir = resolve; }));
    const user = renderizar();

    await user.type(screen.getByLabelText('E-mail'), 'ana@example.com');
    await enviar(user);

    expect(await screen.findByRole('button', { name: 'Enviando…' })).toBeDisabled();
    concluir(null);
    expect(await screen.findByRole('heading', { name: 'Verifique seu e-mail' })).toBeInTheDocument();
  });

  it('no 429, mostra o aviso e a contagem no botão, e libera quando o tempo acaba', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    pedirRedefinicaoDeSenha.mockRejectedValue(new ApiError(429, 'LIMITE_EXCEDIDO', 'Muitas tentativas.', 2));
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderizar();

    await user.type(screen.getByLabelText('E-mail'), 'ana@example.com');
    await enviar(user);

    expect(await screen.findByRole('alert')).toHaveTextContent('Muitas tentativas.');
    expect(screen.getByRole('button', { name: /^Aguarde/ })).toBeDisabled();
    await act(async () => { await vi.advanceTimersByTimeAsync(2500); });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Enviar link' })).toBeEnabled();
  });
});

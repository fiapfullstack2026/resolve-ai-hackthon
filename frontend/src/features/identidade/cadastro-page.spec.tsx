import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../shared/core/api';
import { CadastroPage } from './cadastro-page';

const { cadastrar } = vi.hoisted(() => ({ cadastrar: vi.fn() }));
vi.mock('./identidade.api', () => ({ cadastrar }));

function renderizar() {
  render(<MemoryRouter initialEntries={['/cadastro']}><CadastroPage /></MemoryRouter>);
  return userEvent.setup();
}

async function preencher(user: ReturnType<typeof userEvent.setup>, dados: Partial<Record<string, string>> = {}) {
  const valores = {
    nome: 'Marina Souza',
    email: 'marina@example.com',
    codigoConvite: 'Zk3q8R1vT0wYb7NfLd2xHc5P-eJm9AaU',
    bloco: 'B',
    apartamento: '204',
    senha: 'senha-segura',
    confirmarSenha: 'senha-segura',
    ...dados,
  };
  await user.type(screen.getByLabelText('Nome completo'), valores.nome);
  await user.type(screen.getByLabelText('E-mail'), valores.email);
  await user.type(screen.getByLabelText('Código de convite'), valores.codigoConvite);
  await user.type(screen.getByLabelText('Bloco'), valores.bloco);
  await user.type(screen.getByLabelText('Apartamento'), valores.apartamento);
  await user.type(screen.getByLabelText('Senha'), valores.senha);
  await user.type(screen.getByLabelText('Confirmar senha'), valores.confirmarSenha);
}

const enviar = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole('button', { name: 'Criar conta' }));

describe('CadastroPage', () => {
  beforeEach(() => {
    cadastrar.mockReset();
  });

  it('mostra o formulário com rótulos, dica da senha e a aba Criar conta ativa', () => {
    renderizar();

    expect(screen.getByRole('heading', { name: 'Criar sua conta' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Criar conta' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByLabelText('Senha')).toHaveAccessibleDescription('Mínimo de 8 caracteres');
    expect(screen.getByRole('textbox', { name: 'Código de convite' })).toHaveAccessibleDescription('Peça o código à administração do seu condomínio.');
    expect(screen.queryByLabelText('Condomínio')).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Bloco' })).toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  });

  it('valida os campos sem chamar a API e associa os erros aos campos', async () => {
    const user = renderizar();

    await enviar(user);

    const nome = screen.getByLabelText('Nome completo');
    expect(nome).toHaveAttribute('aria-invalid', 'true');
    expect(nome).toHaveAccessibleDescription('Informe seu nome.');
    expect(nome).toHaveFocus();
    expect(screen.getByLabelText('E-mail')).toHaveAccessibleDescription('Informe seu e-mail.');
    expect(screen.getByLabelText('Código de convite')).toHaveAccessibleDescription('Informe o código de convite.');
    expect(screen.getByLabelText('Bloco')).toHaveAccessibleDescription('Informe o bloco.');
    expect(screen.getByLabelText('Apartamento')).toHaveAccessibleDescription('Informe o apartamento.');
    expect(screen.getByLabelText('Senha')).toHaveAccessibleDescription('A senha deve ter pelo menos 8 caracteres.');
    expect(screen.getByLabelText('Confirmar senha')).toHaveAccessibleDescription('Confirme sua senha.');
    expect(screen.queryByText('Mínimo de 8 caracteres')).not.toBeInTheDocument();
    expect(cadastrar).not.toHaveBeenCalled();
  });

  it('avisa quando a confirmação não confere com a senha', async () => {
    const user = renderizar();
    await preencher(user, { confirmarSenha: 'outra-senha' });

    await enviar(user);

    expect(screen.getByLabelText('Confirmar senha')).toHaveAccessibleDescription('As senhas não conferem.');
    expect(cadastrar).not.toHaveBeenCalled();
  });

  it('envia nome, e-mail, unidade e senha (sem a confirmação) e orienta a entrar após o sucesso', async () => {
    cadastrar.mockResolvedValue({
      id: '66ba0148295f73a3bbc12301', nome: 'Marina Souza', email: 'marina@example.com',
      perfil: 'SOLICITANTE', createdAt: '2026-12-02T00:00:00.000Z', updatedAt: '2026-12-02T00:00:00.000Z',
    });
    const user = renderizar();
    await preencher(user, { email: ' Marina@Example.com ', codigoConvite: ' Zk3q8R1vT0wYb7NfLd2xHc5P-eJm9AaU ', bloco: ' Torre Norte ' });

    await enviar(user);

    expect(cadastrar).toHaveBeenCalledWith({
      nome: 'Marina Souza', email: 'marina@example.com', codigoConvite: 'Zk3q8R1vT0wYb7NfLd2xHc5P-eJm9AaU', bloco: 'Torre Norte',
      apartamento: '204', senha: 'senha-segura',
    });
    const titulo = await screen.findByRole('heading', { name: 'Conta criada!' });
    expect(titulo).toHaveFocus();
    expect(screen.getByRole('status')).toHaveTextContent('marina@example.com');
    expect(screen.getByRole('link', { name: 'Entrar' })).toHaveAttribute('href', '/login');
  });

  it('mostra o e-mail duplicado (409) no campo e-mail', async () => {
    cadastrar.mockRejectedValue(new ApiError(409, 'CONFLITO', 'Já existe uma conta com este e-mail.'));
    const user = renderizar();
    await preencher(user);

    await enviar(user);

    const email = screen.getByLabelText('E-mail');
    expect(await screen.findByText('Já existe uma conta com este e-mail. Entre ou use outro e-mail.')).toBeInTheDocument();
    expect(email).toHaveAttribute('aria-invalid', 'true');
    expect(email).toHaveFocus();
  });

  it.each([
    [new ApiError(0, 'SEM_CONEXAO', 'Não foi possível falar com o servidor. Tente novamente.'), 'Não foi possível falar com o servidor. Tente novamente.'],
    [new Error('inesperado'), 'Não foi possível criar sua conta. Tente novamente.'],
  ])('mostra um alerta geral para %s', async (erro, mensagem) => {
    cadastrar.mockRejectedValue(erro);
    const user = renderizar();
    await preencher(user);

    await enviar(user);

    expect(await screen.findByRole('alert')).toHaveTextContent(mensagem);
    expect(screen.getByRole('heading', { name: 'Criar sua conta' })).toBeInTheDocument();
  });

  it('mostra o erro do convite no campo, com foco, quando a API responde 400', async () => {
    cadastrar.mockRejectedValue(new ApiError(400, 'ENTRADA_INVALIDA', 'Confira os dados enviados.'));
    const user = renderizar();
    await preencher(user);

    await enviar(user);

    const convite = screen.getByLabelText('Código de convite');
    expect(await screen.findByText('Código de convite inválido. Confira com a administração do seu condomínio.')).toBeInTheDocument();
    expect(convite).toHaveAttribute('aria-invalid', 'true');
    expect(convite).toHaveFocus();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('desabilita o botão enquanto o cadastro é enviado', async () => {
    let concluir: (valor: unknown) => void = () => {};
    cadastrar.mockReturnValue(new Promise((resolve) => { concluir = resolve; }));
    const user = renderizar();
    await preencher(user);

    await enviar(user);

    expect(screen.getByRole('button', { name: 'Criando conta…' })).toBeDisabled();
    concluir({ id: '1', nome: 'Marina Souza', email: 'marina@example.com', perfil: 'SOLICITANTE', createdAt: '', updatedAt: '' });
    expect(await screen.findByRole('heading', { name: 'Conta criada!' })).toBeInTheDocument();
  });

  describe('limite de tentativas', () => {
    afterEach(() => { vi.useRealTimers(); });

    it('mostra o aviso e desabilita o envio com a contagem, sem culpar o convite', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      cadastrar.mockRejectedValue(new ApiError(429, 'LIMITE_EXCEDIDO', 'Muitas tentativas.', 90));
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      renderizar();

      await preencher(user);
      await user.click(screen.getByRole('button', { name: 'Criar conta' }));

      expect(await screen.findByRole('alert')).toHaveTextContent('Muitas tentativas.');
      expect(screen.getByRole('button', { name: /^Aguarde 1 min/ })).toBeDisabled();
      expect(screen.getByLabelText('Código de convite')).toHaveValue('Zk3q8R1vT0wYb7NfLd2xHc5P-eJm9AaU');
      expect(screen.queryByText(/Código de convite inválido/)).not.toBeInTheDocument();
    });

    it('libera o envio quando o tempo acaba', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      cadastrar.mockRejectedValue(new ApiError(429, 'LIMITE_EXCEDIDO', 'Muitas tentativas.', 2));
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      renderizar();
      await preencher(user);
      await user.click(screen.getByRole('button', { name: 'Criar conta' }));
      expect(await screen.findByRole('alert')).toBeInTheDocument();

      await act(async () => { await vi.advanceTimersByTimeAsync(2500); });

      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Criar conta' })).toBeEnabled();
    });
  });
});

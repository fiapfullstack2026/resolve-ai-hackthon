import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../../shared/core/api';
import type { Usuario } from '../../identidade/identidade.api';
import { salvarSessao } from '../../identidade/sessao';
import { SessaoProvider } from '../../identidade/sessao-context';
import type { Ocorrencia } from '../services/ocorrencias.api';
import { NovaOcorrenciaPage } from './nova-ocorrencia-page';

const { consultarSessao, abrirOcorrencia } = vi.hoisted(() => ({ consultarSessao: vi.fn(), abrirOcorrencia: vi.fn() }));
vi.mock('../../identidade/identidade.api', () => ({ consultarSessao }));
vi.mock('../services/ocorrencias.api', () => ({ abrirOcorrencia }));

const usuario: Usuario = {
  id: '66ba0148295f73a3bbc12301', nome: 'Marina Souza', email: 'marina@example.com', perfil: 'SOLICITANTE',
  createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
};

// Resposta 201 no formato do contrato (schema Ocorrencia).
const criada: Ocorrencia = {
  id: '66ba0148295f73a3bbc12303',
  titulo: 'Lâmpada queimada na garagem',
  descricao: 'A lâmpada próxima à vaga 32 está queimada.',
  categoria: 'Iluminação',
  localizacao: 'Garagem, subsolo 1',
  imagemUrl: '/api/v1/ocorrencias/66ba0148295f73a3bbc12303/imagem',
  prioridade: 'MEDIA',
  status: 'ABERTA',
  solicitante: usuario.id,
  responsavel: null,
  createdAt: '2026-11-26T17:00:00.000Z',
  updatedAt: '2026-11-26T17:00:00.000Z',
  solucao: null,
  avaliacao: null,
  comentarios: [],
  historico: [],
};

const foto = new File([new Uint8Array([0xff, 0xd8, 0xff])], 'garagem.jpg', { type: 'image/jpeg' });

function renderizar() {
  salvarSessao({ token: 'token-de-teste', usuario });
  consultarSessao.mockResolvedValue(usuario);
  render(
    <SessaoProvider>
      <MemoryRouter initialEntries={['/solicitante/ocorrencias/nova']}>
        <Routes>
          <Route path="/solicitante/ocorrencias/nova" element={<NovaOcorrenciaPage />} />
          <Route path="/solicitante" element={<h1>Minhas ocorrências</h1>} />
        </Routes>
      </MemoryRouter>
    </SessaoProvider>,
  );
  return userEvent.setup();
}

async function preencher(user: ReturnType<typeof userEvent.setup>, { imagem = foto as File | null } = {}) {
  await user.type(screen.getByLabelText('Título'), criada.titulo);
  await user.selectOptions(screen.getByLabelText('Categoria'), 'Iluminação');
  await user.type(screen.getByLabelText('Localização'), criada.localizacao);
  await user.type(screen.getByLabelText('Descrição'), criada.descricao);
  if (imagem) await user.upload(screen.getByLabelText(/^Imagem/), imagem);
}

describe('NovaOcorrenciaPage', () => {
  beforeEach(() => {
    localStorage.clear();
    consultarSessao.mockReset();
    abrirOcorrencia.mockReset();
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:previa'), revokeObjectURL: vi.fn() }));
  });

  it('mostra o formulário do Figma, com os campos rotulados, e marca a aba "Nova ocorrência"', () => {
    renderizar();

    expect(screen.getByRole('heading', { name: 'Nova ocorrência', level: 1 })).toBeInTheDocument();
    for (const rotulo of ['Título', 'Categoria', 'Localização', 'Descrição']) {
      expect(screen.getByLabelText(rotulo)).toBeInTheDocument();
    }
    expect(screen.getByLabelText(/^Imagem/)).toHaveAttribute('type', 'file');
    expect(screen.getByRole('heading', { name: 'O que acontece depois' })).toBeInTheDocument();
    const menu = screen.getByRole('navigation', { name: 'Navegação do solicitante' });
    expect(within(menu).getByRole('link', { name: 'Nova ocorrência' })).toHaveAttribute('aria-current', 'page');
    expect(within(menu).getByRole('link', { name: 'Minhas ocorrências' })).not.toHaveAttribute('aria-current');
  });

  it('aponta cada erro de validação no próprio campo e não envia', async () => {
    const user = renderizar();

    await user.click(screen.getByRole('button', { name: 'Registrar ocorrência' }));

    expect(await screen.findByText('Informe um título.')).toBeInTheDocument();
    expect(screen.getByLabelText('Título')).toHaveAccessibleDescription('Informe um título.');
    expect(screen.getByLabelText('Categoria')).toHaveAccessibleDescription('Escolha uma categoria.');
    expect(screen.getByLabelText('Localização')).toHaveAccessibleDescription('Informe a localização.');
    expect(screen.getByLabelText('Descrição')).toHaveAccessibleDescription('Descreva o que aconteceu.');
    expect(screen.getByLabelText(/^Imagem/)).toHaveAccessibleDescription('Escolha uma imagem.');
    expect(screen.getByLabelText('Título')).toHaveFocus();
    expect(abrirOcorrencia).not.toHaveBeenCalled();
  });

  it('recusa arquivo que não é imagem aceita', async () => {
    const user = userEvent.setup({ applyAccept: false });
    renderizar();
    await preencher(user, { imagem: null });

    await user.upload(screen.getByLabelText(/^Imagem/), new File(['%PDF'], 'laudo.pdf', { type: 'application/pdf' }));
    await user.click(screen.getByRole('button', { name: 'Registrar ocorrência' }));

    expect(await screen.findByText('Use uma imagem JPEG, PNG ou WebP.')).toBeInTheDocument();
    expect(abrirOcorrencia).not.toHaveBeenCalled();
  });

  it('mostra o arquivo escolhido e permite removê-lo', async () => {
    const user = renderizar();

    await user.upload(screen.getByLabelText(/^Imagem/), foto);
    expect(screen.getByText('garagem.jpg')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Remover imagem' }));
    expect(screen.queryByText('garagem.jpg')).not.toBeInTheDocument();
    expect(screen.getByText('escolha um arquivo')).toBeInTheDocument();
  });

  it('envia os campos e a imagem com o token da sessão e confirma o registro', async () => {
    let concluir: (valor: Ocorrencia) => void = () => undefined;
    abrirOcorrencia.mockReturnValue(new Promise<Ocorrencia>((resolve) => { concluir = resolve; }));
    const user = renderizar();
    await preencher(user);

    await user.click(screen.getByRole('button', { name: 'Registrar ocorrência' }));

    expect(await screen.findByRole('button', { name: 'Registrando…' })).toBeDisabled();
    expect(abrirOcorrencia).toHaveBeenCalledWith('token-de-teste', {
      titulo: criada.titulo,
      categoria: 'Iluminação',
      localizacao: criada.localizacao,
      descricao: criada.descricao,
      imagem: foto,
    });

    concluir(criada);
    const titulo = await screen.findByRole('heading', { name: 'Ocorrência registrada!' });
    expect(titulo).toHaveFocus();
    expect(screen.getByRole('status')).toHaveTextContent('código #c12303');
    expect(screen.getByRole('status')).toHaveTextContent('Aberta');
    expect(screen.getByRole('link', { name: 'Ir para minhas ocorrências' })).toHaveAttribute('href', '/solicitante');
  });

  it('volta ao formulário vazio em "Registrar outra"', async () => {
    abrirOcorrencia.mockResolvedValue(criada);
    const user = renderizar();
    await preencher(user);
    await user.click(screen.getByRole('button', { name: 'Registrar ocorrência' }));

    await user.click(await screen.findByRole('button', { name: 'Registrar outra' }));

    expect(screen.getByLabelText('Título')).toHaveValue('');
    expect(screen.getByText('escolha um arquivo')).toBeInTheDocument();
  });

  it.each([
    ['entrada recusada (400)', new ApiError(400, 'ENTRADA_INVALIDA', 'Confira os dados enviados.'), 'Confira os campos e use uma imagem JPEG, PNG ou WebP de até 5 MB.'],
    ['conta sem condomínio (403)', new ApiError(403, 'ACESSO_NEGADO', 'Seu perfil não permite esta operação.'), 'Sua conta não está vinculada a um condomínio.'],
    ['falha de conexão', new ApiError(0, 'SEM_CONEXAO', 'Não foi possível falar com o servidor. Tente novamente.'), 'Não foi possível falar com o servidor.'],
  ])('mantém o que foi preenchido e explica a falha: %s', async (_caso, erro, mensagem) => {
    abrirOcorrencia.mockRejectedValue(erro);
    const user = renderizar();
    await preencher(user);

    await user.click(screen.getByRole('button', { name: 'Registrar ocorrência' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(mensagem);
    expect(screen.getByLabelText('Título')).toHaveValue(criada.titulo);
    expect(screen.getByText('garagem.jpg')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Registrar ocorrência' })).toBeEnabled());
  });

  it('cancela de volta para "Minhas ocorrências"', async () => {
    const user = renderizar();

    await user.click(screen.getByRole('link', { name: 'Cancelar' }));

    expect(screen.getByRole('heading', { name: 'Minhas ocorrências' })).toBeInTheDocument();
  });
});

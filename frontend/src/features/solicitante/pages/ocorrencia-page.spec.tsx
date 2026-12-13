import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../../shared/core/api';
import type { Ocorrencia } from '../../../shared/ocorrencias/ocorrencia.types';
import type { Usuario } from '../../identidade/identidade.api';
import { salvarSessao } from '../../identidade/sessao';
import { SessaoProvider } from '../../identidade/sessao-context';
import { OcorrenciaPage } from './ocorrencia-page';

const { consultarSessao, obterOcorrencia, obterImagem } = vi.hoisted(() => ({
  consultarSessao: vi.fn(), obterOcorrencia: vi.fn(), obterImagem: vi.fn(),
}));
vi.mock('../../identidade/identidade.api', () => ({ consultarSessao }));
vi.mock('../../../shared/ocorrencias/ocorrencias.api', () => ({ obterOcorrencia, obterImagem }));

const usuario: Usuario = {
  id: '66ba0148295f73a3bbc12301', nome: 'Marina Souza', email: 'marina@example.com', perfil: 'SOLICITANTE',
  createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
};
const GESTOR = '66ba0148295f73a3bbc12302';

// Resposta 200 no formato do contrato (schema Ocorrencia).
const ocorrencia: Ocorrencia = {
  id: '66ba0148295f73a3bbc11042',
  titulo: 'Vazamento no corredor do Bloco B',
  descricao: 'Água escorrendo do teto perto do apartamento 204.',
  categoria: 'Vazamentos',
  localizacao: 'Bloco B, 2º andar',
  imagemUrl: '/api/v1/ocorrencias/66ba0148295f73a3bbc11042/imagem',
  prioridade: 'ALTA',
  status: 'EM_ATENDIMENTO',
  solicitante: usuario.id,
  responsavel: GESTOR,
  createdAt: '2026-11-24T12:00:00.000Z',
  updatedAt: '2026-11-25T12:00:00.000Z',
  solucao: null,
  avaliacao: null,
  comentarios: [
    { id: 'c1', texto: 'O vazamento aumentou à noite.', autor: usuario.id, dataHora: '2026-11-24T21:10:00.000Z' },
    { id: 'c2', texto: 'A equipe hidráulica já foi acionada.', autor: GESTOR, dataHora: '2026-11-25T12:45:00.000Z' },
  ],
  historico: [
    { statusAnterior: 'ABERTA', novoStatus: 'EM_ANALISE', dataHora: '2026-11-24T13:00:00.000Z', usuarioResponsavel: GESTOR, observacao: 'Vistoria agendada' },
    { statusAnterior: 'EM_ANALISE', novoStatus: 'EM_ATENDIMENTO', dataHora: '2026-11-25T12:00:00.000Z', usuarioResponsavel: GESTOR, observacao: 'Equipe hidráulica acionada' },
  ],
};

function renderizar(id = ocorrencia.id) {
  salvarSessao({ token: 'token-de-teste', usuario });
  consultarSessao.mockResolvedValue(usuario);
  render(
    <SessaoProvider>
      <MemoryRouter initialEntries={[`/solicitante/ocorrencias/${id}`]}>
        <Routes>
          <Route path="/solicitante/ocorrencias/:id" element={<OcorrenciaPage />} />
          <Route path="/solicitante" element={<h1>Lista</h1>} />
        </Routes>
      </MemoryRouter>
    </SessaoProvider>,
  );
  return userEvent.setup();
}

describe('OcorrenciaPage', () => {
  beforeEach(() => {
    localStorage.clear();
    consultarSessao.mockReset();
    obterOcorrencia.mockReset();
    obterImagem.mockReset();
    obterImagem.mockResolvedValue(new Blob([new Uint8Array([0xff, 0xd8, 0xff])], { type: 'image/jpeg' }));
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:imagem'), revokeObjectURL: vi.fn() }));
  });

  it('mostra o carregamento e busca o detalhe pelo id da rota, com o token da sessão', () => {
    obterOcorrencia.mockReturnValue(new Promise(() => undefined));

    renderizar();

    expect(screen.getByRole('heading', { name: 'Ocorrência #c11042', level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Carregando a ocorrência');
    expect(obterOcorrencia).toHaveBeenCalledWith('token-de-teste', ocorrencia.id);
    expect(screen.getByRole('link', { name: /Voltar para minhas ocorrências/ })).toHaveAttribute('href', '/solicitante');
  });

  it('mostra título, status, prioridade, local, data de abertura e descrição', async () => {
    obterOcorrencia.mockResolvedValue(ocorrencia);

    renderizar();

    const destaque = await screen.findByRole('article', { name: ocorrencia.titulo });
    expect(within(destaque).getByText('Em atendimento')).toBeInTheDocument();
    expect(within(destaque).getByText('Alta')).toBeInTheDocument();
    expect(within(destaque).getByText('Vazamentos · Bloco B, 2º andar')).toBeInTheDocument();
    expect(within(destaque).getByText('Aberta em 24/11/2026')).toBeInTheDocument();
    expect(within(destaque).getByText(ocorrencia.descricao)).toBeInTheDocument();
  });

  it('carrega a imagem protegida com o token e a exibe por uma URL local', async () => {
    obterOcorrencia.mockResolvedValue(ocorrencia);

    renderizar();

    const imagem = await screen.findByRole('img', { name: `Imagem enviada na ocorrência ${ocorrencia.titulo}` });
    expect(imagem).toHaveAttribute('src', 'blob:imagem');
    expect(obterImagem).toHaveBeenCalledWith('token-de-teste', ocorrencia.imagemUrl);
  });

  it('avisa quando a imagem não carrega e permite tentar de novo', async () => {
    obterOcorrencia.mockResolvedValue(ocorrencia);
    obterImagem.mockRejectedValueOnce(new ApiError(500, 'ERRO_INTERNO', 'Falhou.'));
    const user = renderizar();

    const secao = await screen.findByRole('region', { name: 'Imagem' });
    expect(await within(secao).findByRole('alert')).toHaveTextContent('Não foi possível carregar a imagem.');
    await user.click(within(secao).getByRole('button', { name: 'Tentar novamente' }));

    expect(await within(secao).findByRole('img')).toHaveAttribute('src', 'blob:imagem');
  });

  it('mostra o histórico com as transições e a próxima etapa, e os comentários por papel', async () => {
    obterOcorrencia.mockResolvedValue(ocorrencia);

    renderizar();

    const historico = await screen.findByRole('region', { name: 'Histórico' });
    const etapas = within(historico).getAllByRole('listitem');
    expect(etapas.map((etapa) => etapa.querySelector('span > span')?.textContent)).toEqual([
      'Aberta', 'Aberta → Em análise', 'Em análise → Em atendimento', 'Resolvida (pendente)', 'Sua avaliação (pendente)',
    ]);
    expect(within(historico).getByText('Equipe hidráulica acionada')).toBeInTheDocument();
    expect(within(historico).getByText('Próxima etapa')).toBeInTheDocument();

    const comentarios = screen.getByRole('region', { name: 'Comentários' });
    expect(within(comentarios).getAllByRole('listitem').map((item) => item.querySelector('span')?.textContent)).toEqual(['Você', 'Gestão']);
    expect(within(comentarios).getByText('A equipe hidráulica já foi acionada.')).toBeInTheDocument();
  });

  it('mostra a solução aplicada quando a ocorrência foi resolvida', async () => {
    obterOcorrencia.mockResolvedValue({ ...ocorrencia, status: 'RESOLVIDA', solucao: 'Cano substituído.' });

    renderizar();

    const solucao = await screen.findByRole('region', { name: 'Solução aplicada' });
    expect(solucao).toHaveTextContent('Cano substituído.');
  });

  it('trata 404, inclusive de ocorrência de outra pessoa, como não encontrada', async () => {
    obterOcorrencia.mockRejectedValue(new ApiError(404, 'NAO_ENCONTRADO', 'Recurso não encontrado.'));

    renderizar();

    expect(await screen.findByRole('heading', { name: 'Ocorrência não encontrada' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver minhas ocorrências' })).toHaveAttribute('href', '/solicitante');
    expect(obterImagem).not.toHaveBeenCalled();
  });

  it('mostra a falha e tenta de novo', async () => {
    obterOcorrencia
      .mockRejectedValueOnce(new ApiError(0, 'SEM_CONEXAO', 'Não foi possível falar com o servidor. Tente novamente.'))
      .mockResolvedValueOnce(ocorrencia);
    const user = renderizar();

    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível falar com o servidor.');
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));

    expect(await screen.findByRole('article', { name: ocorrencia.titulo })).toBeInTheDocument();
  });
});

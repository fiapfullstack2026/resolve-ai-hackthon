import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../../shared/core/api';
import type { Ocorrencia, OcorrenciaResumo, PaginaOcorrencias } from '../../../shared/ocorrencias/ocorrencia.types';
import type { Usuario } from '../../identidade/identidade.api';
import { salvarSessao } from '../../identidade/sessao';
import { SessaoProvider } from '../../identidade/sessao-context';
import { MinhasOcorrenciasPage, POR_PAGINA } from './minhas-ocorrencias-page';

const { consultarSessao, listarMinhasOcorrencias, obterOcorrencia } = vi.hoisted(() => ({
  consultarSessao: vi.fn(), listarMinhasOcorrencias: vi.fn(), obterOcorrencia: vi.fn(),
}));
vi.mock('../../identidade/identidade.api', () => ({ consultarSessao }));
vi.mock('../services/ocorrencias.api', () => ({ listarMinhasOcorrencias }));
vi.mock('../../../shared/ocorrencias/ocorrencias.api', () => ({ obterOcorrencia }));

const usuario: Usuario = {
  id: '66ba0148295f73a3bbc12301', nome: 'Marina Souza', email: 'marina@example.com', perfil: 'SOLICITANTE',
  createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
};

// Itens no formato do contrato (schema OcorrenciaResumo), das mais recentes para as mais antigas.
const resumo = (id: string, titulo: string, status: OcorrenciaResumo['status']): OcorrenciaResumo => ({
  id,
  titulo,
  descricao: `Descrição de ${titulo}`,
  categoria: 'Iluminação',
  localizacao: 'Hall do Bloco B',
  imagemUrl: `/api/v1/ocorrencias/${id}/imagem`,
  prioridade: 'ALTA',
  status,
  solicitante: usuario.id,
  responsavel: null,
  createdAt: '2026-11-24T12:00:00.000Z',
  updatedAt: '2026-11-24T12:00:00.000Z',
});
const resolvida = resumo('66ba0148295f73a3bbc11039', 'Rampa sem corrimão', 'RESOLVIDA');
const emAtendimento = resumo('66ba0148295f73a3bbc11042', 'Vazamento no corredor', 'EM_ATENDIMENTO');
const aberta = resumo('66ba0148295f73a3bbc11041', 'Lâmpada queimada', 'ABERTA');

const pagina = (items: OcorrenciaResumo[], extra: Partial<PaginaOcorrencias> = {}): PaginaOcorrencias => ({
  items, page: 1, limit: POR_PAGINA, total: items.length, ...extra,
});

const detalheDe = (item: OcorrenciaResumo): Ocorrencia => ({
  ...item,
  solucao: null,
  avaliacao: null,
  comentarios: [],
  historico: [{
    statusAnterior: 'ABERTA', novoStatus: 'EM_ANALISE', dataHora: '2026-11-24T13:00:00.000Z',
    usuarioResponsavel: '66ba0148295f73a3bbc12302', observacao: 'Vistoria agendada',
  }],
});

function Local() {
  const { pathname, search } = useLocation();
  return <p data-testid="local">{pathname}{search}</p>;
}

function renderizar(rota = '/solicitante') {
  salvarSessao({ token: 'token-de-teste', usuario });
  consultarSessao.mockResolvedValue(usuario);
  render(
    <SessaoProvider>
      <MemoryRouter initialEntries={[rota]}>
        <Routes>
          <Route path="/solicitante" element={<MinhasOcorrenciasPage />} />
          <Route path="/solicitante/ocorrencias/nova" element={<h1>Nova ocorrência</h1>} />
          <Route path="/solicitante/ocorrencias/:id" element={<h1>Detalhe</h1>} />
        </Routes>
        <Local />
      </MemoryRouter>
    </SessaoProvider>,
  );
  return userEvent.setup();
}

describe('MinhasOcorrenciasPage', () => {
  beforeEach(() => {
    localStorage.clear();
    consultarSessao.mockReset();
    listarMinhasOcorrencias.mockReset();
    obterOcorrencia.mockReset();
    obterOcorrencia.mockImplementation(async (_token: string, id: string) => detalheDe(id === emAtendimento.id ? emAtendimento : aberta));
  });

  it('mostra o carregamento e pede a primeira página com o token da sessão', async () => {
    listarMinhasOcorrencias.mockReturnValue(new Promise(() => undefined));

    renderizar();

    expect(screen.getByRole('heading', { name: 'Minhas ocorrências', level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Carregando suas ocorrências');
    expect(listarMinhasOcorrencias).toHaveBeenCalledWith('token-de-teste', { page: 1, limit: POR_PAGINA });
  });

  it('destaca a ocorrência em andamento mais recente, com status e prioridade, e lista as demais em cards', async () => {
    listarMinhasOcorrencias.mockResolvedValue(pagina([resolvida, emAtendimento, aberta]));

    renderizar();

    const destaque = await screen.findByRole('article', { name: 'Vazamento no corredor' });
    expect(within(destaque).getByText('#c11042')).toBeInTheDocument();
    expect(within(destaque).getByText('Em atendimento')).toBeInTheDocument();
    expect(within(destaque).getByText('Prioridade')).toBeInTheDocument();
    expect(within(destaque).getByText('Alta')).toBeInTheDocument();
    expect(within(destaque).getByText('Iluminação · Hall do Bloco B · Aberta em 24/11')).toBeInTheDocument();

    const cards = screen.getAllByRole('article').filter((card) => card !== destaque);
    expect(cards.map((card) => within(card).getByRole('heading').textContent)).toEqual(['Rampa sem corrimão', 'Lâmpada queimada']);
    expect(within(cards[0]).getByText('Resolvida')).toBeInTheDocument();
    expect(within(cards[1]).getByText('Aberta')).toBeInTheDocument();
  });

  it('mostra o andamento da ocorrência em destaque, carregado do detalhe', async () => {
    listarMinhasOcorrencias.mockResolvedValue(pagina([emAtendimento, aberta]));

    renderizar();

    const andamento = await screen.findByRole('region', { name: 'Andamento do #c11042' });
    expect(obterOcorrencia).toHaveBeenCalledWith('token-de-teste', emAtendimento.id);
    expect(within(andamento).getByText('Em análise')).toBeInTheDocument();
    expect(within(andamento).getByText(/por você/)).toBeInTheDocument();
  });

  it('leva ao detalhe pelo "Ver detalhes" de um card', async () => {
    listarMinhasOcorrencias.mockResolvedValue(pagina([emAtendimento, aberta]));
    const user = renderizar();

    const card = await screen.findByRole('article', { name: 'Lâmpada queimada' });
    await user.click(within(card).getByRole('link', { name: 'Ver detalhes' }));

    expect(screen.getByTestId('local')).toHaveTextContent(`/solicitante/ocorrencias/${aberta.id}`);
  });

  it('sem ocorrência em andamento, mostra só os cards e nenhum andamento', async () => {
    listarMinhasOcorrencias.mockResolvedValue(pagina([resolvida]));

    renderizar();

    expect(await screen.findByRole('article', { name: 'Rampa sem corrimão' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: /Andamento/ })).not.toBeInTheDocument();
    expect(obterOcorrencia).not.toHaveBeenCalled();
  });

  it('pagina pela URL e pede a página escolhida', async () => {
    listarMinhasOcorrencias.mockImplementation(async (_token: string, { page }: { page: number }) => (
      page === 1 ? pagina([emAtendimento], { total: 11 }) : pagina([resolvida], { page: 2, total: 11 })
    ));
    const user = renderizar();

    expect(await screen.findByText(`Mostrando 1–${POR_PAGINA} de 11`)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Próxima' }));

    expect(await screen.findByRole('article', { name: 'Rampa sem corrimão' })).toBeInTheDocument();
    expect(listarMinhasOcorrencias).toHaveBeenLastCalledWith('token-de-teste', { page: 2, limit: POR_PAGINA });
    expect(screen.getByTestId('local')).toHaveTextContent('/solicitante?page=2');
  });

  it('lê a página da URL ao voltar do detalhe', async () => {
    listarMinhasOcorrencias.mockResolvedValue(pagina([resolvida], { page: 2, total: 11 }));

    renderizar('/solicitante?page=2');

    expect(await screen.findByRole('article', { name: 'Rampa sem corrimão' })).toBeInTheDocument();
    expect(listarMinhasOcorrencias).toHaveBeenCalledWith('token-de-teste', { page: 2, limit: POR_PAGINA });
  });

  it('convida a registrar a primeira ocorrência quando a lista está vazia', async () => {
    listarMinhasOcorrencias.mockResolvedValue(pagina([]));

    renderizar();

    expect(await screen.findByRole('heading', { name: 'Você ainda não registrou ocorrências' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Registrar a primeira' })).toHaveAttribute('href', '/solicitante/ocorrencias/nova');
    expect(screen.queryByRole('navigation', { name: 'Paginação das ocorrências' })).not.toBeInTheDocument();
  });

  it('mostra a falha e tenta de novo', async () => {
    listarMinhasOcorrencias
      .mockRejectedValueOnce(new ApiError(500, 'ERRO_INTERNO', 'Não foi possível concluir a operação.'))
      .mockResolvedValueOnce(pagina([aberta]));
    const user = renderizar();

    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível carregar suas ocorrências.');
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));

    expect(await screen.findByRole('article', { name: 'Lâmpada queimada' })).toBeInTheDocument();
    expect(listarMinhasOcorrencias).toHaveBeenCalledTimes(2);
  });

  it('oferece "Registrar ocorrência" no cabeçalho', async () => {
    listarMinhasOcorrencias.mockResolvedValue(pagina([aberta]));

    renderizar();

    expect(screen.getByRole('link', { name: 'Registrar ocorrência' })).toHaveAttribute('href', '/solicitante/ocorrencias/nova');
  });
});

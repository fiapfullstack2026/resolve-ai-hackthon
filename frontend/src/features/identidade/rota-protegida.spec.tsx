import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiGet } from '../../shared/core/api';
import { GestorHome } from '../gestor/gestor-home';
import { AreaAutenticada } from './area-autenticada';
import type { Sessao, Usuario } from './identidade.api';
import { destinoDaRota, RotaProtegida } from './rota-protegida';
import { SessaoProvider } from './sessao-context';
import { lerSessao, salvarSessao } from './sessao';

const { consultarSessao } = vi.hoisted(() => ({ consultarSessao: vi.fn() }));
vi.mock('./identidade.api', () => ({ consultarSessao }));

const usuarioDe = (perfil: Usuario['perfil'], nome = 'Marina'): Usuario => ({
  id: '66ba0148295f73a3bbc12301', nome, email: 'marina@example.com', perfil,
  createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
});
const sessaoDe = (perfil: Usuario['perfil']): Sessao => ({ token: 'token-de-teste', usuario: usuarioDe(perfil) });

function renderizar(rota: string) {
  render(
    <SessaoProvider>
      <MemoryRouter initialEntries={[rota]}>
        <Routes>
          <Route path="/login" element={<h1>Tela de login</h1>} />
          <Route element={<RotaProtegida perfil="SOLICITANTE" />}>
            {/* Destino simples: o guarda não depende do que a área do solicitante carrega. */}
            <Route path="/solicitante" element={<AreaAutenticada><h1>Área do solicitante</h1></AreaAutenticada>} />
          </Route>
          <Route element={<RotaProtegida perfil="GESTOR" />}>
            <Route path="/gestor" element={<GestorHome />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </SessaoProvider>,
  );
}

describe('destinoDaRota', () => {
  it('decide por perfil', () => {
    expect(destinoDaRota(undefined, 'GESTOR')).toBe('/login');
    expect(destinoDaRota('GESTOR', 'GESTOR')).toBeNull();
    expect(destinoDaRota('SOLICITANTE', 'GESTOR')).toBe('/solicitante');
    expect(destinoDaRota('GESTOR', 'SOLICITANTE')).toBe('/gestor');
  });
});

describe('rotas protegidas', () => {
  beforeEach(() => {
    consultarSessao.mockReset();
    localStorage.clear();
  });

  it('leva ao login quem não tem sessão', () => {
    renderizar('/gestor');

    expect(screen.getByRole('heading', { name: 'Tela de login' })).toBeInTheDocument();
    expect(consultarSessao).not.toHaveBeenCalled();
  });

  it('mostra a área ao perfil certo e usa o perfil devolvido por /auth/me', async () => {
    salvarSessao(sessaoDe('GESTOR'));
    consultarSessao.mockResolvedValue(usuarioDe('GESTOR', 'Carlos Lima'));

    renderizar('/gestor');

    expect(screen.getByRole('status')).toHaveTextContent('Verificando');
    expect(await screen.findByRole('heading', { name: 'Área do gestor' })).toBeInTheDocument();
    expect(consultarSessao).toHaveBeenCalledWith('token-de-teste');
    expect(screen.getByText('Carlos Lima · Gestor')).toBeInTheDocument();
  });

  it('leva o perfil errado à própria área', async () => {
    salvarSessao(sessaoDe('SOLICITANTE'));
    consultarSessao.mockResolvedValue(usuarioDe('SOLICITANTE'));

    renderizar('/gestor');

    expect(await screen.findByRole('heading', { name: 'Área do solicitante' })).toBeInTheDocument();
  });

  it('usa o perfil atual da API quando ele mudou desde o login', async () => {
    salvarSessao(sessaoDe('GESTOR'));
    consultarSessao.mockResolvedValue(usuarioDe('SOLICITANTE'));

    renderizar('/gestor');

    expect(await screen.findByRole('heading', { name: 'Área do solicitante' })).toBeInTheDocument();
    expect(lerSessao()?.usuario.perfil).toBe('SOLICITANTE');
  });

  it('descarta a sessão e vai ao login quando a API responde 401', async () => {
    salvarSessao(sessaoDe('GESTOR'));
    consultarSessao.mockImplementation(async (token: string) => {
      // Mesmo caminho do cliente real: o 401 de chamada autenticada derruba a sessão.
      const fetchMock = vi.fn().mockResolvedValue(new Response('{"codigo":"NAO_AUTENTICADO","mensagem":"x"}', { status: 401 }));
      vi.stubGlobal('fetch', fetchMock);
      await apiGet('/auth/me', token);
    });

    renderizar('/gestor');

    expect(await screen.findByRole('heading', { name: 'Tela de login' })).toBeInTheDocument();
    expect(lerSessao()).toBeNull();
    vi.unstubAllGlobals();
  });

  it('mantém a sessão guardada quando /auth/me falha por conexão', async () => {
    salvarSessao(sessaoDe('GESTOR'));
    consultarSessao.mockRejectedValue(new ApiError(0, 'SEM_CONEXAO', 'Sem conexão.'));

    renderizar('/gestor');

    expect(await screen.findByRole('heading', { name: 'Área do gestor' })).toBeInTheDocument();
    expect(lerSessao()).not.toBeNull();
  });

  it('Sair encerra a sessão e leva ao login', async () => {
    salvarSessao(sessaoDe('SOLICITANTE'));
    consultarSessao.mockResolvedValue(usuarioDe('SOLICITANTE'));
    const user = userEvent.setup();
    renderizar('/solicitante');

    await user.click(await screen.findByRole('button', { name: 'Sair' }));

    await waitFor(() => expect(screen.getByRole('heading', { name: 'Tela de login' })).toBeInTheDocument());
    expect(lerSessao()).toBeNull();
  });
});

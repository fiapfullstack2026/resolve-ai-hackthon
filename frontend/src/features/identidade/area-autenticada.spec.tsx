import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AreaAutenticada } from './area-autenticada';
import type { Usuario } from './identidade.api';
import { salvarSessao } from './sessao';
import { SessaoProvider } from './sessao-context';

const { consultarSessao } = vi.hoisted(() => ({ consultarSessao: vi.fn() }));
vi.mock('./identidade.api', () => ({ consultarSessao }));

const base = { id: '66ba0148295f73a3bbc12301', email: 'x@example.com', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' };
const aurora = { id: '66ba0148295f73a3bbc12399', nome: 'Residencial Aurora' };
const bela = { id: '66ba0148295f73a3bbc12398', nome: 'Bela Vista' };

async function renderizarCom(usuario: Usuario) {
  salvarSessao({ token: 'token-de-teste', usuario });
  consultarSessao.mockResolvedValue(usuario);
  render(
    <SessaoProvider>
      <MemoryRouter><AreaAutenticada><p>conteúdo</p></AreaAutenticada></MemoryRouter>
    </SessaoProvider>,
  );
  await screen.findByText('conteúdo');
}

describe('AreaAutenticada', () => {
  beforeEach(() => {
    localStorage.clear();
    consultarSessao.mockReset();
  });

  it('mostra o condomínio do solicitante no menu', async () => {
    await renderizarCom({ ...base, nome: 'Marina', perfil: 'SOLICITANTE', condominio: aurora });

    expect(screen.getByRole('banner')).toHaveTextContent('Resolve Aí · Residencial Aurora');
    expect(screen.getByText('Marina · Solicitante')).toBeInTheDocument();
  });

  it('mostra "N condomínios" para o gestor com mais de um', async () => {
    await renderizarCom({ ...base, nome: 'Carlos', perfil: 'GESTOR', condominios: [aurora, bela] });

    expect(screen.getByRole('banner')).toHaveTextContent('Resolve Aí · 2 condomínios');
  });

  it('mostra o nome quando o gestor tem um só condomínio e nada quando não há vínculo', async () => {
    await renderizarCom({ ...base, nome: 'Carlos', perfil: 'GESTOR', condominios: [bela] });
    expect(screen.getByRole('banner')).toHaveTextContent('Resolve Aí · Bela Vista');
  });

  it('não inventa condomínio para conta sem vínculo', async () => {
    await renderizarCom({ ...base, nome: 'Carlos', perfil: 'GESTOR' });

    expect(screen.getByRole('banner')).not.toHaveTextContent('· ');
    expect(screen.getByRole('banner')).not.toHaveTextContent('condomín');
  });
});

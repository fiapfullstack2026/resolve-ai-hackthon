import { afterEach, describe, expect, it, vi } from 'vitest';
import { API_BASE_URL, ApiError, apiPost } from './api';

const fetchMock = vi.fn();
vi.stubGlobal('fetch', fetchMock);

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json' },
});

describe('apiPost', () => {
  afterEach(() => {
    fetchMock.mockReset();
  });

  it('envia JSON para a URL base e devolve o corpo da resposta', async () => {
    fetchMock.mockResolvedValue(json(201, { id: '1' }));

    await expect(apiPost('/auth/cadastro', { nome: 'Ana' })).resolves.toEqual({ id: '1' });
    expect(fetchMock).toHaveBeenCalledWith(`${API_BASE_URL}/auth/cadastro`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nome: 'Ana' }),
    });
  });

  it('converte o corpo Erro da API em ApiError', async () => {
    fetchMock.mockResolvedValue(json(409, { codigo: 'CONFLITO', mensagem: 'Já existe uma conta com este e-mail.' }));

    const erro = await apiPost('/auth/cadastro', {}).catch((error: unknown) => error);
    expect(erro).toBeInstanceOf(ApiError);
    expect(erro).toMatchObject({ status: 409, codigo: 'CONFLITO', message: 'Já existe uma conta com este e-mail.' });
  });

  it('usa uma mensagem genérica quando a resposta de erro não é JSON', async () => {
    fetchMock.mockResolvedValue(new Response('Bad Gateway', { status: 502 }));

    await expect(apiPost('/x', {})).rejects.toMatchObject({
      status: 502, codigo: 'ERRO_DESCONHECIDO', message: 'Não foi possível concluir a operação.',
    });
  });

  it('informa falha de conexão quando o fetch é rejeitado', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    await expect(apiPost('/x', {})).rejects.toMatchObject({ status: 0, codigo: 'SEM_CONEXAO' });
  });
});

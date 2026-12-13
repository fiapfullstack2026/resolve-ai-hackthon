import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  API_BASE_URL, ApiError, aoReceberNaoAutenticado, apiGet, apiGetArquivo, apiPost, apiPostFormulario, urlNaApi,
} from './api';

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

  it('lê o Retry-After do 429 em segundos', async () => {
    fetchMock.mockResolvedValue(new Response(
      JSON.stringify({ codigo: 'LIMITE_EXCEDIDO', mensagem: 'Muitas tentativas.' }),
      { status: 429, headers: { 'Content-Type': 'application/json', 'Retry-After': '90' } },
    ));

    await expect(apiPost('/auth/login', {})).rejects.toMatchObject({ status: 429, codigo: 'LIMITE_EXCEDIDO', retryAfter: 90 });
  });

  it.each([['ausente', undefined], ['ilegível', 'em breve'], ['zero', '0']])('deixa retryAfter indefinido quando o cabeçalho é %s', async (_caso, valor) => {
    fetchMock.mockResolvedValue(new Response(
      JSON.stringify({ codigo: 'LIMITE_EXCEDIDO', mensagem: 'Muitas tentativas.' }),
      { status: 429, headers: valor === undefined ? {} : { 'Retry-After': valor } },
    ));

    const erro = await apiPost('/auth/login', {}).catch((error: unknown) => error);
    expect(erro).toMatchObject({ status: 429 });
    expect((erro as ApiError).retryAfter).toBeUndefined();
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

describe('apiPostFormulario', () => {
  afterEach(() => {
    fetchMock.mockReset();
  });

  it('envia o FormData com o token e deixa o Content-Type (com o boundary) para o navegador', async () => {
    fetchMock.mockResolvedValue(json(201, { id: '1' }));
    const formulario = new FormData();
    formulario.append('titulo', 'Lâmpada apagada');

    await expect(apiPostFormulario('/ocorrencias', formulario, 'tok')).resolves.toEqual({ id: '1' });
    expect(fetchMock).toHaveBeenCalledWith(`${API_BASE_URL}/ocorrencias`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok' },
      body: formulario,
    });
  });

  it('converte o corpo Erro da API em ApiError', async () => {
    fetchMock.mockResolvedValue(json(400, { codigo: 'ENTRADA_INVALIDA', mensagem: 'Confira os dados enviados.' }));

    await expect(apiPostFormulario('/ocorrencias', new FormData(), 'tok'))
      .rejects.toMatchObject({ status: 400, codigo: 'ENTRADA_INVALIDA' });
  });
});

describe('apiGet', () => {
  afterEach(() => {
    fetchMock.mockReset();
  });

  it('envia o token no cabeçalho Authorization, sem corpo', async () => {
    fetchMock.mockResolvedValue(json(200, { id: '1' }));

    await expect(apiGet('/auth/me', 'tok')).resolves.toEqual({ id: '1' });
    expect(fetchMock).toHaveBeenCalledWith(`${API_BASE_URL}/auth/me`, { method: 'GET', headers: { Authorization: 'Bearer tok' } });
  });

  it('avisa quem trata a perda de sessão quando a API responde 401 ao token', async () => {
    const tratar = vi.fn();
    const desfazer = aoReceberNaoAutenticado(tratar);
    fetchMock.mockResolvedValue(json(401, { codigo: 'NAO_AUTENTICADO', mensagem: 'Credenciais ou token inválidos.' }));

    await expect(apiGet('/auth/me', 'tok')).rejects.toMatchObject({ status: 401, codigo: 'NAO_AUTENTICADO' });
    expect(tratar).toHaveBeenCalledOnce();
    desfazer();
  });

  it('não trata 403 nem falha de conexão como perda de sessão', async () => {
    const tratar = vi.fn();
    const desfazer = aoReceberNaoAutenticado(tratar);
    fetchMock.mockResolvedValueOnce(json(403, { codigo: 'ACESSO_NEGADO', mensagem: 'Seu perfil não permite esta operação.' }));
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));

    await expect(apiGet('/gestao/dashboard', 'tok')).rejects.toMatchObject({ status: 403 });
    await expect(apiGet('/gestao/dashboard', 'tok')).rejects.toMatchObject({ status: 0 });
    expect(tratar).not.toHaveBeenCalled();
    desfazer();
  });

  it('não trata como perda de sessão o 401 de uma chamada sem token (login)', async () => {
    const tratar = vi.fn();
    const desfazer = aoReceberNaoAutenticado(tratar);
    fetchMock.mockResolvedValue(json(401, { codigo: 'NAO_AUTENTICADO', mensagem: 'x' }));

    await expect(apiPost('/auth/login', {})).rejects.toMatchObject({ status: 401 });
    expect(tratar).not.toHaveBeenCalled();
    desfazer();
  });
});

describe('urlNaApi', () => {
  const origemDaApi = new URL(API_BASE_URL, window.location.origin).origin;

  it('resolve o caminho devolvido pela API na origem da API', () => {
    expect(urlNaApi('/api/v1/ocorrencias/1/imagem')).toBe(`${origemDaApi}/api/v1/ocorrencias/1/imagem`);
  });

  it.each(['https://outro.example.com/imagem.jpg', '//outro.example.com/imagem.jpg'])('recusa %s, de outra origem', (caminho) => {
    expect(urlNaApi(caminho)).toBeNull();
  });
});

describe('apiGetArquivo', () => {
  afterEach(() => {
    fetchMock.mockReset();
  });

  it('baixa o arquivo com o token da sessão e devolve o Blob', async () => {
    fetchMock.mockResolvedValue(new Response(new Uint8Array([0xff, 0xd8, 0xff]), { status: 200, headers: { 'Content-Type': 'image/jpeg' } }));

    const arquivo = await apiGetArquivo('/api/v1/ocorrencias/1/imagem', 'token-de-teste');

    expect(arquivo.size).toBe(3);
    expect(fetchMock).toHaveBeenCalledWith(urlNaApi('/api/v1/ocorrencias/1/imagem'), {
      method: 'GET',
      headers: { Authorization: 'Bearer token-de-teste' },
    });
  });

  it('converte o erro da API em ApiError', async () => {
    fetchMock.mockResolvedValue(json(404, { codigo: 'NAO_ENCONTRADO', mensagem: 'Recurso não encontrado.' }));

    await expect(apiGetArquivo('/api/v1/ocorrencias/1/imagem', 't')).rejects.toMatchObject({ status: 404, codigo: 'NAO_ENCONTRADO' });
  });

  it('não envia o token para outra origem', async () => {
    await expect(apiGetArquivo('https://outro.example.com/x.jpg', 't')).rejects.toBeInstanceOf(ApiError);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

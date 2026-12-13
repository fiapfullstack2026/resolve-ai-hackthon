export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api/v1';

/** Erro no formato `Erro` do OpenAPI ({ codigo, mensagem }). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly codigo: string,
    mensagem: string,
    /** Segundos de espera informados pela API (cabeçalho `Retry-After`), no 429. */
    readonly retryAfter?: number,
  ) {
    super(mensagem);
    this.name = 'ApiError';
  }
}

type PerdaDeSessao = () => void;
let aoPerderSessao: PerdaDeSessao | null = null;

/** Registra quem trata um 401 em chamada autenticada (token expirado ou revogado). Retorna a função que desfaz o registro. */
export function aoReceberNaoAutenticado(tratar: PerdaDeSessao) {
  aoPerderSessao = tratar;
  return () => {
    if (aoPerderSessao === tratar) aoPerderSessao = null;
  };
}

/** Corpo da requisição: JSON ou multipart (`FormData`, cujo Content-Type com o boundary o navegador define). */
type Corpo = { json: unknown } | { formulario: FormData };

async function enviar(metodo: 'GET' | 'POST', url: string, corpo?: Corpo, token?: string) {
  const headers: Record<string, string> = {};
  if (corpo && 'json' in corpo) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetch(url, {
      method: metodo,
      headers,
      ...(corpo && { body: 'json' in corpo ? JSON.stringify(corpo.json) : corpo.formulario }),
    });
  } catch {
    throw new ApiError(0, 'SEM_CONEXAO', 'Não foi possível falar com o servidor. Tente novamente.');
  }

  if (!response.ok) {
    // Só um token enviado e recusado derruba a sessão; o 401 do login não passa por aqui.
    if (response.status === 401 && token) aoPerderSessao?.();
    const erro = await response.json().catch(() => null) as { codigo?: string; mensagem?: string } | null;
    const espera = Number.parseInt(response.headers.get('Retry-After') ?? '', 10);
    throw new ApiError(
      response.status,
      erro?.codigo ?? 'ERRO_DESCONHECIDO',
      erro?.mensagem ?? 'Não foi possível concluir a operação.',
      response.status === 429 && espera > 0 ? espera : undefined,
    );
  }
  return response;
}

async function requisitar<T>(metodo: 'GET' | 'POST', path: string, corpo?: Corpo, token?: string): Promise<T> {
  const response = await enviar(metodo, `${API_BASE_URL}${path}`, corpo, token);
  return await response.json().catch(() => null) as T;
}

export function apiPost<T>(path: string, body: unknown, token?: string) {
  return requisitar<T>('POST', path, { json: body }, token);
}

/** POST multipart autenticado, para envios com arquivo. */
export function apiPostFormulario<T>(path: string, formulario: FormData, token: string) {
  return requisitar<T>('POST', path, { formulario }, token);
}

/** GET autenticado com o token da sessão. */
export function apiGet<T>(path: string, token: string) {
  return requisitar<T>('GET', path, undefined, token);
}

/**
 * URL absoluta de um caminho que a API devolve pronto, como `imagemUrl` (`/api/v1/...`), resolvida na origem da API.
 * `null` se o caminho apontar para outra origem: o token da sessão só vai para a API.
 */
export function urlNaApi(caminho: string) {
  const base = new URL(API_BASE_URL, window.location.origin);
  const url = new URL(caminho, base);
  return url.origin === base.origin ? url.href : null;
}

/** GET autenticado de um arquivo (como a imagem protegida de uma ocorrência), pelo caminho que a API devolveu. */
export async function apiGetArquivo(caminho: string, token: string): Promise<Blob> {
  const url = urlNaApi(caminho);
  if (!url) throw new ApiError(0, 'URL_INVALIDA', 'Endereço de arquivo fora da API.');
  return (await enviar('GET', url, undefined, token)).blob();
}

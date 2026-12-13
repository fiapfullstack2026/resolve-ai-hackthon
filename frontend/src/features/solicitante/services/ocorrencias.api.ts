import { apiGet, apiPostFormulario } from '../../../shared/core/api';
import type { Ocorrencia, PaginaOcorrencias } from '../../../shared/ocorrencias/ocorrencia.types';

export type { Ocorrencia } from '../../../shared/ocorrencias/ocorrencia.types';

/** Schema `Abertura`: os campos de texto e o arquivo da imagem. */
export type Abertura = {
  titulo: string;
  descricao: string;
  categoria: string;
  localizacao: string;
  imagem: File;
};

/** `POST /ocorrencias` em multipart, com o token da sessão. */
export function abrirOcorrencia(token: string, { imagem, ...campos }: Abertura) {
  const formulario = new FormData();
  for (const [campo, valor] of Object.entries(campos)) formulario.append(campo, valor);
  formulario.append('imagem', imagem, imagem.name);
  return apiPostFormulario<Ocorrencia>('/ocorrencias', formulario, token);
}

/** `GET /ocorrencias/minhas`: uma página das ocorrências abertas pelo solicitante da sessão, das mais recentes às mais antigas. */
export function listarMinhasOcorrencias(token: string, { page, limit }: { page: number; limit: number }) {
  const query = new URLSearchParams({ page: String(page), limit: String(limit) });
  return apiGet<PaginaOcorrencias>(`/ocorrencias/minhas?${query}`, token);
}

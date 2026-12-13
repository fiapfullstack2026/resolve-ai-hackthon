import { apiGet, apiGetArquivo } from '../core/api';
import type { Ocorrencia } from './ocorrencia.types';

/** `GET /ocorrencias/{id}`: detalhe para o dono ou para um gestor do condomínio. Fora disso, a API responde 404. */
export function obterOcorrencia(token: string, id: string) {
  return apiGet<Ocorrencia>(`/ocorrencias/${encodeURIComponent(id)}`, token);
}

/** Baixa a imagem pela `imagemUrl` autorizada, que exige o token da sessão. */
export function obterImagem(token: string, imagemUrl: string) {
  return apiGetArquivo(imagemUrl, token);
}

import type { OcorrenciaLida } from './ocorrencia.repository.js';

/**
 * URL de acesso autorizado à imagem (`GET /ocorrencias/{id}/imagem`). O cliente nunca recebe a referência interna
 * do arquivo, só esta URL, que exige a sessão do dono ou de um gestor do condomínio.
 */
export const urlDaImagem = (id: string) => `/api/v1/ocorrencias/${id}/imagem`;

/** Schema `OcorrenciaResumo` do OpenAPI. Deixa de fora campos internos, como `condominioId` e `imagem`. */
export function paraResumo(ocorrencia: OcorrenciaLida) {
  const id = String(ocorrencia._id);
  return {
    id,
    titulo: ocorrencia.titulo,
    descricao: ocorrencia.descricao,
    categoria: ocorrencia.categoria,
    localizacao: ocorrencia.localizacao,
    imagemUrl: urlDaImagem(id),
    prioridade: ocorrencia.prioridade,
    status: ocorrencia.status,
    solicitante: String(ocorrencia.solicitante),
    responsavel: ocorrencia.responsavel ? String(ocorrencia.responsavel) : null,
    createdAt: ocorrencia.createdAt.toISOString(),
    updatedAt: ocorrencia.updatedAt.toISOString(),
  };
}

/** Schema `Ocorrencia` do OpenAPI: o resumo com solução, avaliação, comentários e histórico. */
export function paraOcorrencia(ocorrencia: OcorrenciaLida) {
  const { avaliacao } = ocorrencia;
  return {
    ...paraResumo(ocorrencia),
    solucao: ocorrencia.solucao ?? null,
    avaliacao: avaliacao ? { nota: avaliacao.nota, ...(avaliacao.comentario && { comentario: avaliacao.comentario }) } : null,
    comentarios: (ocorrencia.comentarios ?? []).map((comentario) => ({
      id: String(comentario._id),
      texto: comentario.texto,
      autor: String(comentario.autor),
      dataHora: comentario.dataHora.toISOString(),
    })),
    historico: (ocorrencia.historico ?? []).map((item) => ({
      statusAnterior: item.statusAnterior,
      novoStatus: item.novoStatus,
      dataHora: item.dataHora.toISOString(),
      usuarioResponsavel: String(item.usuarioResponsavel),
      observacao: item.observacao,
    })),
  };
}

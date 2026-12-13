/** Tipos das ocorrências conforme os schemas do OpenAPI, usados pelas áreas do solicitante e do gestor. */

export type StatusOcorrencia = 'ABERTA' | 'EM_ANALISE' | 'EM_ATENDIMENTO' | 'RESOLVIDA' | 'CANCELADA';

export type PrioridadeOcorrencia = 'BAIXA' | 'MEDIA' | 'ALTA';

/** Schema `OcorrenciaResumo`: o item das listas. */
export type OcorrenciaResumo = {
  id: string;
  titulo: string;
  descricao: string;
  categoria: string;
  localizacao: string;
  /** URL autorizada da imagem: exige o token da sessão (veja `ImagemProtegida`). */
  imagemUrl: string;
  prioridade: PrioridadeOcorrencia;
  status: StatusOcorrencia;
  solicitante: string;
  responsavel: string | null;
  createdAt: string;
  updatedAt: string;
};

/** Schema `Historico`: uma mudança de status. */
export type TransicaoStatus = {
  statusAnterior: StatusOcorrencia;
  novoStatus: StatusOcorrencia;
  dataHora: string;
  usuarioResponsavel: string;
  observacao: string;
};

/** Schema `Comentario`. */
export type Comentario = { id: string; texto: string; autor: string; dataHora: string };

/** Schema `Ocorrencia`: o detalhe, compartilhado entre solicitante e gestor. */
export type Ocorrencia = OcorrenciaResumo & {
  solucao: string | null;
  avaliacao: { nota: number; comentario?: string } | null;
  comentarios: Comentario[];
  historico: TransicaoStatus[];
};

/** Schema `PaginaOcorrencias`. */
export type PaginaOcorrencias = {
  items: OcorrenciaResumo[];
  page: number;
  limit: number;
  total: number;
};

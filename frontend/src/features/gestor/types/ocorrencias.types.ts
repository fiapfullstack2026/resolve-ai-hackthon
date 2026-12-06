export type StatusOcorrencia =
  | "ABERTA"
  | "EM_ANALISE"
  | "EM_ATENDIMENTO"
  | "RESOLVIDA"
  | "CANCELADA";

export type PrioridadeOcorrencia = "BAIXA" | "MEDIA" | "ALTA";

export type OcorrenciaResumo = {
  id: string;
  titulo: string;
  descricao: string;
  categoria: string;
  localizacao: string;
  imagemUrl: string;
  prioridade: PrioridadeOcorrencia;
  status: StatusOcorrencia;
  solicitante: string;
  responsavel: string | null;
  createdAt: string;
  updatedAt: string;
};

export type PaginaOcorrencias = {
  items: OcorrenciaResumo[];
  page: number;
  limit: number;
  total: number;
};

export type FiltrosOcorrencias = {
  busca?: string;
  categoria?: string;
  status?: StatusOcorrencia;
  prioridade?: PrioridadeOcorrencia;
  page: number;
  limit: number;
};

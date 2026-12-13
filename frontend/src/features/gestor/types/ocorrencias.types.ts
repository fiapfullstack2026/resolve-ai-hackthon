import type { PrioridadeOcorrencia, StatusOcorrencia } from "../../../shared/ocorrencias/ocorrencia.types";

export type {
  OcorrenciaResumo,
  PaginaOcorrencias,
  PrioridadeOcorrencia,
  StatusOcorrencia,
} from "../../../shared/ocorrencias/ocorrencia.types";

export type FiltrosOcorrencias = {
  busca?: string;
  categoria?: string;
  status?: StatusOcorrencia;
  prioridade?: PrioridadeOcorrencia;
  page: number;
  limit: number;
};

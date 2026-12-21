import type {
  PrioridadeOcorrencia,
  StatusOcorrencia,
} from "../../shared/ocorrencias/ocorrencia.types";

export type Dashboard = {
  total: number;
  porStatus: Record<StatusOcorrencia, number>;
  porPrioridade: Record<PrioridadeOcorrencia, number>;
};

export function calcularDashboard(
  itens: { status: StatusOcorrencia; prioridade: PrioridadeOcorrencia }[],
): Dashboard {
  const dashboard: Dashboard = {
    total: itens.length,
    porStatus: {
      ABERTA: 0,
      EM_ANALISE: 0,
      EM_ATENDIMENTO: 0,
      RESOLVIDA: 0,
      CANCELADA: 0,
    },
    porPrioridade: { BAIXA: 0, MEDIA: 0, ALTA: 0 },
  };

  for (const item of itens) {
    dashboard.porStatus[item.status] += 1;
    dashboard.porPrioridade[item.prioridade] += 1;
  }

  return dashboard;
}

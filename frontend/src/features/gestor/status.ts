import type { StatusOcorrencia } from "../../shared/ocorrencias/ocorrencia.types";

const TRANSICOES: Record<StatusOcorrencia, StatusOcorrencia[]> = {
  ABERTA: ["EM_ANALISE", "CANCELADA"],
  EM_ANALISE: ["EM_ATENDIMENTO", "CANCELADA"],
  EM_ATENDIMENTO: ["RESOLVIDA", "CANCELADA"],
  RESOLVIDA: [],
  CANCELADA: [],
};

export function proximosStatus(atual: StatusOcorrencia) {
  return TRANSICOES[atual];
}

export function validarMudanca(
  atual: StatusOcorrencia,
  novo: StatusOcorrencia,
  observacao: string,
  solucao: string,
): string | null {
  if (!TRANSICOES[atual].includes(novo))
    return "Mudança de status não permitida.";
  if (!observacao.trim()) return "Escreva a observação da alteração.";
  if (novo === "RESOLVIDA" && !solucao.trim())
    return "Descreva a solução aplicada.";
  return null;
}

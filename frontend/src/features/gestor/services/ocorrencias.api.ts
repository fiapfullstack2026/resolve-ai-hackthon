import dadosMock from "../mocks/ocorrencias.mock.json";

import type {
  OcorrenciaResumo,
  FiltrosOcorrencias,
  PaginaOcorrencias,
} from "../types/ocorrencias.types";

import type {
  PrioridadeOcorrencia,
  StatusOcorrencia,
  TransicaoStatus,
} from "../../../shared/ocorrencias/ocorrencia.types";
import { validarMudanca } from "../status";

const ocorrencias = dadosMock.items as OcorrenciaResumo[];

const PRIORIDADES_VALIDAS: PrioridadeOcorrencia[] = ["BAIXA", "MEDIA", "ALTA"];

function normalizarTexto(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export async function listarOcorrencias(
  filtros: FiltrosOcorrencias,
): Promise<PaginaOcorrencias> {
  const { busca, categoria, status, prioridade, page, limit } = filtros;

  await new Promise((resolve) => setTimeout(resolve, 500));

  if (
    !Number.isInteger(page) ||
    !Number.isInteger(limit) ||
    page < 1 ||
    limit < 1
  ) {
    throw new Error("Parâmetros de paginação inválidos.");
  }

  const termoBusca = normalizarTexto(busca ?? "");

  const filtradas = ocorrencias.filter((ocorrencia) => {
    const titulo = normalizarTexto(ocorrencia.titulo);
    const codigo = normalizarTexto(`#${ocorrencia.id.slice(-6)}`);

    const correspondeBusca =
      !termoBusca || titulo.includes(termoBusca) || codigo.includes(termoBusca);

    return (
      correspondeBusca &&
      (!categoria || ocorrencia.categoria === categoria) &&
      (!status || ocorrencia.status === status) &&
      (!prioridade || ocorrencia.prioridade === prioridade)
    );
  });

  const inicio = (page - 1) * limit;
  const fim = inicio + limit;

  return {
    items: filtradas.slice(inicio, fim),
    page,
    limit,
    total: filtradas.length,
  };
}

export function listarCategorias(): string[] {
  return [
    ...new Set(ocorrencias.map((ocorrencia) => ocorrencia.categoria)),
  ].sort();
}

export async function buscarOcorrenciaPorId(
  id: string,
): Promise<OcorrenciaResumo | null> {
  await new Promise((resolve) => setTimeout(resolve, 300));

  return ocorrencias.find((ocorrencia) => ocorrencia.id === id) ?? null;
}

export async function atualizarPrioridadeOcorrencia(
  id: string,
  novaPrioridade: PrioridadeOcorrencia,
): Promise<OcorrenciaResumo> {
  await new Promise((resolve) => setTimeout(resolve, 300));

  if (!id || !id.trim()) {
    throw new Error("Identificador da ocorrência inválido.");
  }

  if (!PRIORIDADES_VALIDAS.includes(novaPrioridade)) {
    throw new Error("Prioridade inválida.");
  }

  const ocorrencia = ocorrencias.find((item) => item.id === id);

  if (!ocorrencia) {
    throw new Error("Ocorrência não encontrada.");
  }

  ocorrencia.prioridade = novaPrioridade;
  ocorrencia.updatedAt = new Date().toISOString();

  return ocorrencia;
}

export const GESTORES_SIMULADOS = ["João Pereira", "Ana Rocha", "Carlos Lima"];

export async function atribuirResponsavelOcorrencia(
  id: string,
  responsavel: string,
): Promise<OcorrenciaResumo> {
  const ocorrencia = ocorrencias.find((item) => item.id === id);

  if (!ocorrencia) throw new Error("Ocorrência não encontrada.");
  if (!GESTORES_SIMULADOS.includes(responsavel)) {
    throw new Error("Responsável inválido.");
  }

  ocorrencia.responsavel = responsavel;
  ocorrencia.updatedAt = new Date().toISOString();

  return ocorrencia;
}

const andamentos = new Map<
  string,
  { historico: TransicaoStatus[]; solucao: string | null }
>();

function historicoSimulado(id: string): TransicaoStatus[] {
  const ocorrencia = ocorrencias.find((item) => item.id === id);
  if (!ocorrencia) return [];

  const fluxo: StatusOcorrencia[] = [
    "ABERTA",
    "EM_ANALISE",
    "EM_ATENDIMENTO",
    "RESOLVIDA",
  ];
  const caminho: StatusOcorrencia[] =
    ocorrencia.status === "CANCELADA"
      ? ["ABERTA", "CANCELADA"]
      : fluxo.slice(0, fluxo.indexOf(ocorrencia.status) + 1);
  const abertura = new Date(ocorrencia.createdAt).getTime();

  return caminho.slice(1).map((novoStatus, indice) => ({
    statusAnterior: caminho[indice],
    novoStatus,
    dataHora: new Date(abertura + (indice + 1) * 3_600_000).toISOString(),
    usuarioResponsavel: ocorrencia.responsavel ?? "",
    observacao: "Registro fictício",
  }));
}

export function buscarAndamento(id: string) {
  return (
    andamentos.get(id) ?? { historico: historicoSimulado(id), solucao: null }
  );
}

export async function atualizarStatusOcorrencia(
  id: string,
  statusAnterior: StatusOcorrencia,
  novoStatus: StatusOcorrencia,
  observacao: string,
  solucao: string,
  usuarioResponsavel: string,
): Promise<OcorrenciaResumo> {
  const ocorrencia = ocorrencias.find((item) => item.id === id);

  if (!ocorrencia) throw new Error("Ocorrência não encontrada.");
  if (ocorrencia.status !== statusAnterior) {
    throw new Error("O status já mudou. Recarregue a página.");
  }
  const erro = validarMudanca(statusAnterior, novoStatus, observacao, solucao);
  if (erro) throw new Error(erro);

  const dataHora = new Date().toISOString();
  const andamento = buscarAndamento(id);
  andamentos.set(id, {
    solucao: novoStatus === "RESOLVIDA" ? solucao.trim() : andamento.solucao,
    historico: [
      ...andamento.historico,
      {
        statusAnterior,
        novoStatus,
        dataHora,
        usuarioResponsavel,
        observacao: observacao.trim(),
      },
    ],
  });
  ocorrencia.status = novoStatus;
  ocorrencia.updatedAt = dataHora;

  return ocorrencia;
}

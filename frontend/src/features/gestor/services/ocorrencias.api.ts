import dadosMock from "../mocks/ocorrencias.mock.json";

import type {
  OcorrenciaResumo,
  FiltrosOcorrencias,
  PaginaOcorrencias,
} from "../types/ocorrencias.types";

const ocorrencias = dadosMock.items as OcorrenciaResumo[];

// Normaliza o texto para facilitar a busca.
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

  // Simula o tempo de resposta da API.
  await new Promise((resolve) => setTimeout(resolve, 500));

  // Valida os parâmetros de paginação.
  if (
    !Number.isInteger(page) ||
    !Number.isInteger(limit) ||
    page < 1 ||
    limit < 1
  ) {
    throw new Error("Parâmetros de paginação inválidos.");
  }

  const termoBusca = normalizarTexto(busca ?? "");

  // Aplica a busca e os filtros combinados.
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

  // Aplica a paginação.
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

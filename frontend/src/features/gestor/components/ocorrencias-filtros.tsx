import type {
  FiltrosOcorrencias,
  StatusOcorrencia,
  PrioridadeOcorrencia,
} from "../types/ocorrencias.types";

type OcorrenciasFiltrosProps = {
  filtros: FiltrosOcorrencias;
  categorias: string[];
  onChange: (filtros: FiltrosOcorrencias) => void;
};

const SELECT_STYLE = `
  h-9 w-full min-w-0 cursor-pointer
  rounded-field border border-field
  bg-white px-3 text-xs font-medium text-ink
  transition-colors
  hover:border-muted
  focus:border-brand
  focus:outline-none
  focus:ring-1 focus:ring-brand
`;

export function OcorrenciasFiltros({
  filtros,
  categorias,
  onChange,
}: OcorrenciasFiltrosProps) {
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
      <input
        type="search"
        aria-label="Buscar ocorrência"
        placeholder="Buscar ocorrência"
        className="h-9 w-full min-w-0 rounded-field border border-field bg-white px-3 text-xs text-ink outline-none placeholder:text-placeholder transition-colors hover:border-muted focus:border-brand focus:ring-1 focus:ring-brand"
        value={filtros.busca ?? ""}
        onChange={(event) =>
          onChange({
            ...filtros,
            busca: event.target.value || undefined,
            page: 1,
          })
        }
      />

      <select
        aria-label="Filtrar por categoria"
        className={SELECT_STYLE}
        value={filtros.categoria ?? ""}
        onChange={(event) =>
          onChange({
            ...filtros,
            categoria: event.target.value || undefined,
            page: 1,
          })
        }
      >
        <option value="">Todas as categorias</option>

        {categorias.map((categoria) => (
          <option key={categoria} value={categoria}>
            {categoria}
          </option>
        ))}
      </select>

      <select
        aria-label="Filtrar por status"
        className={SELECT_STYLE}
        value={filtros.status ?? ""}
        onChange={(event) =>
          onChange({
            ...filtros,
            status: (event.target.value as StatusOcorrencia) || undefined,
            page: 1,
          })
        }
      >
        <option value="">Todos os status</option>
        <option value="ABERTA">Aberta</option>
        <option value="EM_ANALISE">Em análise</option>
        <option value="EM_ATENDIMENTO">Em atendimento</option>
        <option value="RESOLVIDA">Resolvida</option>
        <option value="CANCELADA">Cancelada</option>
      </select>

      <select
        aria-label="Filtrar por prioridade"
        className={SELECT_STYLE}
        value={filtros.prioridade ?? ""}
        onChange={(event) =>
          onChange({
            ...filtros,
            prioridade:
              (event.target.value as PrioridadeOcorrencia) || undefined,
            page: 1,
          })
        }
      >
        <option value="">Todas as prioridades</option>
        <option value="BAIXA">Baixa</option>
        <option value="MEDIA">Média</option>
        <option value="ALTA">Alta</option>
      </select>
    </div>
  );
}

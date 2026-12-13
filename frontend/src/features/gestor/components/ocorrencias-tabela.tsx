import type { OcorrenciaResumo } from "../types/ocorrencias.types";
import { OcorrenciaStatus } from "../../../shared/ocorrencias/ocorrencia-status";
import { OcorrenciaPrioridade } from "../../../shared/ocorrencias/ocorrencia-prioridade";

type OcorrenciasTabelaProps = {
  ocorrencias: OcorrenciaResumo[];
  onSelecionar: (id: string) => void;
};

export function OcorrenciasTabela({
  ocorrencias,
  onSelecionar,
}: OcorrenciasTabelaProps) {
  return (
    <div className="overflow-x-auto rounded-xl border border-line bg-white">
      <table className="w-full min-w-[700px] text-left text-sm">
        <thead className="bg-canvas">
          <tr className="border-b border-line text-xs font-bold uppercase tracking-wide text-muted">
            <th scope="col" className="px-3 py-2">
              Código
            </th>

            <th scope="col" className="px-3 py-2">
              Título
            </th>

            <th scope="col" className="px-3 py-2">
              Categoria
            </th>

            <th scope="col" className="px-3 py-2">
              Prioridade
            </th>

            <th scope="col" className="px-3 py-2">
              Status
            </th>

            <th scope="col" className="px-3 py-2">
              Responsável
            </th>
          </tr>
        </thead>

        <tbody>
          {ocorrencias.map((ocorrencia) => (
            <tr
              key={ocorrencia.id}
              className="border-b border-line transition-colors last:border-b-0 hover:bg-canvas"
            >
              <td className="whitespace-nowrap px-3 py-2 font-bold text-ink">
                #{ocorrencia.id.slice(-6)}
              </td>
              <td className="px-3 py-2">
                <button
                  type="button"
                  onClick={() => onSelecionar(ocorrencia.id)}
                  className="cursor-pointer rounded-sm text-left font-normal text-ink transition-colors hover:text-brand hover:underline focus-visible:outline-2 focus-visible:outline-brand"
                >
                  {ocorrencia.titulo}
                </button>
              </td>
              <td className="px-3 py-2 font-normal text-ink">
                {ocorrencia.categoria}
              </td>{" "}
              <td className="whitespace-nowrap px-3 py-2">
                <OcorrenciaPrioridade prioridade={ocorrencia.prioridade} />
              </td>
              <td className="whitespace-nowrap px-3 py-2">
                <OcorrenciaStatus status={ocorrencia.status} />
              </td>
              <td className="px-3 py-2 font-normal text-ink">
                {ocorrencia.responsavel ?? "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

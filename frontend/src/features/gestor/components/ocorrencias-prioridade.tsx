import type { PrioridadeOcorrencia } from "../types/ocorrencias.types";

const PRIORIDADE_CONFIG = {
  BAIXA: {
    label: "Baixa",
    cor: "text-[#48474F]",
    barra: "bg-[#48474F]",
    nivel: 1,
  },
  MEDIA: {
    label: "Média",
    cor: "text-[#704500]",
    barra: "bg-[#704500]",
    nivel: 2,
  },
  ALTA: {
    label: "Alta",
    cor: "text-[#87340D]",
    barra: "bg-[#87340D]",
    nivel: 3,
  },
};

type OcorrenciaPrioridadeProps = {
  prioridade: PrioridadeOcorrencia;
};

export function OcorrenciaPrioridade({
  prioridade,
}: OcorrenciaPrioridadeProps) {
  const config = PRIORIDADE_CONFIG[prioridade];

  return (
    <span
      className={`inline-flex items-center gap-1.5
        whitespace-nowrap text-xs font-semibold ${config.cor}`}
    >
      <span aria-hidden="true" className="flex shrink-0 items-end gap-[2px]">
        {[5, 8, 11, 14].map((altura, index) => (
          <span
            key={altura}
            style={{ height: altura }}
            className={`w-[3px] rounded-[1px] ${
              index < config.nivel ? config.barra : "bg-[#DAD7DF]"
            }`}
          />
        ))}
      </span>

      {config.label}
    </span>
  );
}

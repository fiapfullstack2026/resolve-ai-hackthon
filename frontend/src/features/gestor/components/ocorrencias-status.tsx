import type { StatusOcorrencia } from "../types/ocorrencias.types";

const STATUS_CONFIG = {
  ABERTA: {
    label: "Aberta",
    estilo: "bg-[#FCE0E6] text-[#81243F]",
    ponto: "bg-[#CB6682]",
  },
  EM_ANALISE: {
    label: "Em análise",
    estilo: "bg-[#FAE7D2] text-[#78420C]",
    ponto: "bg-[#BE812D]",
  },
  EM_ATENDIMENTO: {
    label: "Em atendimento",
    estilo: "bg-[#E9E5FC] text-[#493A86]",
    ponto: "bg-[#9180D5]",
  },
  RESOLVIDA: {
    label: "Resolvida",
    estilo: "bg-[#D5F0E8] text-[#005B4B]",
    ponto: "bg-[#329F8C]",
  },
  CANCELADA: {
    label: "Cancelada",
    estilo: "bg-[#E9E9EB] text-[#48474D]",
    ponto: "bg-[#929197]",
  },
};

type OcorrenciaStatusProps = {
  status: StatusOcorrencia;
};

export function OcorrenciaStatus({ status }: OcorrenciaStatusProps) {
  const config = STATUS_CONFIG[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5
        whitespace-nowrap rounded-full px-2.5 py-1
        text-xs font-semibold ${config.estilo}`}
    >
      <span
        aria-hidden="true"
        className={`h-1.5 w-1.5 shrink-0 rounded-full ${config.ponto}`}
      />
      {config.label}
    </span>
  );
}

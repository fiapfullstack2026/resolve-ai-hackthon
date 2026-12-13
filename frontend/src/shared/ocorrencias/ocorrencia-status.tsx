import type { StatusOcorrencia } from "./ocorrencia.types";

export const ROTULO_STATUS: Record<StatusOcorrencia, string> = {
  ABERTA: "Aberta",
  EM_ANALISE: "Em análise",
  EM_ATENDIMENTO: "Em atendimento",
  RESOLVIDA: "Resolvida",
  CANCELADA: "Cancelada",
};

const STATUS_CONFIG = {
  ABERTA: {
    estilo: "bg-[#FCE0E6] text-[#81243F]",
    ponto: "bg-[#CB6682]",
  },
  EM_ANALISE: {
    estilo: "bg-[#FAE7D2] text-[#78420C]",
    ponto: "bg-[#BE812D]",
  },
  EM_ATENDIMENTO: {
    estilo: "bg-[#E9E5FC] text-[#493A86]",
    ponto: "bg-[#9180D5]",
  },
  RESOLVIDA: {
    estilo: "bg-[#D5F0E8] text-[#005B4B]",
    ponto: "bg-[#329F8C]",
  },
  CANCELADA: {
    estilo: "bg-[#E9E9EB] text-[#48474D]",
    ponto: "bg-[#929197]",
  },
};

const TAMANHOS = {
  /** Tabela do gestor. */
  compacto: { selo: "gap-1 px-2 py-0.5 text-xs font-semibold", ponto: "h-1.5 w-1.5" },
  /** StatusBadge do Figma, nos cartões e no destaque da ocorrência. */
  padrao: { selo: "gap-[7px] px-[13px] py-1 text-[13px] font-extrabold", ponto: "h-2 w-2" },
};

type OcorrenciaStatusProps = {
  status: StatusOcorrencia;
  tamanho?: keyof typeof TAMANHOS;
};

export function OcorrenciaStatus({ status, tamanho = "compacto" }: OcorrenciaStatusProps) {
  const config = STATUS_CONFIG[status];
  const medidas = TAMANHOS[tamanho];

  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full leading-normal ${medidas.selo} ${config.estilo}`}
    >
      <span
        aria-hidden="true"
        className={`shrink-0 rounded-full ${medidas.ponto} ${config.ponto}`}
      />
      {ROTULO_STATUS[status]}
    </span>
  );
}

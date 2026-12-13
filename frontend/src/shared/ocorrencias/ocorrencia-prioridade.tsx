import type { PrioridadeOcorrencia } from "./ocorrencia.types";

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

const ESTILOS = {
  /** Tabela do gestor: só o texto e as barras. */
  texto: {
    rotulo: "gap-1 text-xs font-semibold",
    barras: "gap-[2px]",
    barra: "w-[2px] rounded-[1px]",
    alturas: [4, 6, 9, 12],
  },
  /** PriorityIndicator do Figma com `pill`: fundo branco, sobre o destaque da ocorrência. */
  pilula: {
    rotulo: "gap-[9px] rounded-full bg-white px-[13px] py-1 text-sm font-extrabold",
    barras: "gap-[2px]",
    barra: "w-1 rounded-[2px]",
    alturas: [6, 9, 12, 15],
  },
};

type OcorrenciaPrioridadeProps = {
  prioridade: PrioridadeOcorrencia;
  estilo?: keyof typeof ESTILOS;
};

export function OcorrenciaPrioridade({
  prioridade,
  estilo = "texto",
}: OcorrenciaPrioridadeProps) {
  const config = PRIORIDADE_CONFIG[prioridade];
  const medidas = ESTILOS[estilo];

  return (
    <span
      className={`inline-flex items-center whitespace-nowrap leading-normal ${medidas.rotulo} ${config.cor}`}
    >
      <span aria-hidden="true" className={`flex shrink-0 items-end ${medidas.barras}`}>
        {medidas.alturas.map((altura, index) => (
          <span
            key={altura}
            style={{ height: altura }}
            className={`${medidas.barra} ${
              index < config.nivel ? config.barra : "bg-[#DAD7DF]"
            }`}
          />
        ))}
      </span>

      {/* Na tabela, a coluna já diz que é prioridade; no destaque, o leitor de tela precisa do contexto. */}
      {estilo === "pilula" && <span className="sr-only">Prioridade</span>}
      {config.label}
    </span>
  );
}

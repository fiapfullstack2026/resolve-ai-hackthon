import { useEffect, useState } from "react";

import { ROTULO_STATUS } from "../../../shared/ocorrencias/ocorrencia-status";
import type { StatusOcorrencia } from "../../../shared/ocorrencias/ocorrencia.types";
import { calcularDashboard, type Dashboard } from "../dashboard";
import { listarOcorrencias } from "../services/ocorrencias.api";

const CORES: Record<StatusOcorrencia, string> = {
  ABERTA: "#CB6682",
  EM_ANALISE: "#BE812D",
  EM_ATENDIMENTO: "#9180D5",
  RESOLVIDA: "#329F8C",
  CANCELADA: "#929197",
};

export function Indicadores() {
  const [dados, setDados] = useState<Dashboard | null>(null);
  const [erro, setErro] = useState(false);

  useEffect(() => {
    let ativo = true;

    // Dados simulados: depois, trocar por GET /api/v1/gestao/dashboard.
    listarOcorrencias({ page: 1, limit: 10_000 })
      .then((pagina) => ativo && setDados(calcularDashboard(pagina.items)))
      .catch(() => ativo && setErro(true));

    return () => {
      ativo = false;
    };
  }, []);

  if (erro)
    return <p role="alert">Não foi possível carregar os indicadores.</p>;
  if (!dados) return <p role="status">Carregando indicadores...</p>;
  if (dados.total === 0) return <p>Ainda não há ocorrências.</p>;

  const cartoes = [
    {
      titulo: "Prioridade alta",
      valor: dados.porPrioridade.ALTA,
      destaque: true,
    },
    { titulo: "Abertas", valor: dados.porStatus.ABERTA },
    { titulo: "Em atendimento", valor: dados.porStatus.EM_ATENDIMENTO },
    { titulo: "Resolvidas", valor: dados.porStatus.RESOLVIDA },
  ];

  const status = Object.keys(CORES) as StatusOcorrencia[];
  let acumulado = 0;
  const fatias = status.map((item) => {
    const inicio = acumulado;
    acumulado += (dados.porStatus[item] / dados.total) * 100;
    return `${CORES[item]} ${inicio}% ${acumulado}%`;
  });

  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-[repeat(4,1fr)_1.9fr]">
      {cartoes.map((cartao) => (
        <article
          key={cartao.titulo}
          className={`rounded-card border p-5 ${
            cartao.destaque
              ? "border-brand bg-brand text-white"
              : "border-line bg-white text-ink"
          }`}
        >
          <p className="text-sm">{cartao.titulo}</p>
          <p className="mt-2 text-4xl font-extrabold">{cartao.valor}</p>
        </article>
      ))}

      <article className="col-span-2 flex items-center gap-5 rounded-card border border-line bg-white p-5 lg:col-span-1">
        <div
          aria-hidden="true"
          className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full"
          style={{ background: `conic-gradient(${fatias.join(", ")})` }}
        >
          <div className="h-16 w-16 rounded-full bg-white" />
        </div>
        <div className="text-xs text-ink">
          <p className="mb-1 font-extrabold">Por status</p>
          <ul>
            {status.map((item) => (
              <li key={item} className="flex items-center gap-2">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ background: CORES[item] }}
                />
                {ROTULO_STATUS[item]}: {dados.porStatus[item]}
              </li>
            ))}
          </ul>
        </div>
      </article>
    </div>
  );
}

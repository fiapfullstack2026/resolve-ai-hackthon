import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { AreaAutenticada } from "../../identidade/area-autenticada";
import { Carregando } from "../../../shared/ui/estado-de-carga";
import { Button } from "../../../shared/ui/button";

import { GestaoForm } from "../components/gestao-form";
import {
  buscarOcorrenciaPorId,
  atualizarPrioridadeOcorrencia,
} from "../services/ocorrencias.api";

import type { OcorrenciaResumo } from "../types/ocorrencias.types";
import type { PrioridadeOcorrencia } from "../../../shared/ocorrencias/ocorrencia.types";

export function GestaoOcorrenciaPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [ocorrencia, setOcorrencia] = useState<OcorrenciaResumo | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [mensagem, setMensagem] = useState("");
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    let ativo = true;

    async function carregar() {
      if (!id) {
        setErro("Identificador da ocorrência não informado.");
        setCarregando(false);
        return;
      }

      try {
        const resultado = await buscarOcorrenciaPorId(id);

        if (ativo) {
          if (!resultado) {
            setErro("Ocorrência não encontrada.");
          } else {
            setOcorrencia(resultado);
          }
        }
      } catch {
        if (ativo) {
          setErro("Não foi possível carregar a ocorrência.");
        }
      } finally {
        if (ativo) setCarregando(false);
      }
    }

    void carregar();

    return () => {
      ativo = false;
    };
  }, [id]);

  async function salvarAlteracoes(novaPrioridade: PrioridadeOcorrencia) {
    if (!id || salvando) return;

    setSalvando(true);
    setErro("");
    setMensagem("");

    try {
      const atualizada = await atualizarPrioridadeOcorrencia(
        id,
        novaPrioridade,
      );

      setOcorrencia(atualizada);

      navigate(`/gestor/ocorrencias/${id}`, {
        state: { prioridadeAtualizada: true },
      });
    } catch (error) {
      setErro(
        error instanceof Error
          ? error.message
          : "Não foi possível atualizar a prioridade.",
      );
    } finally {
      setSalvando(false);
    }
  }

  return (
    <AreaAutenticada>
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
        <div>
          <button
            type="button"
            onClick={() => navigate(`/gestor/ocorrencias/${id}`)}
            className="mb-4 text-sm font-bold text-brand hover:underline"
          >
            ← Voltar para os detalhes
          </button>

          <h1 className="text-3xl font-extrabold text-ink">
            Gestão da ocorrência
          </h1>

          <p className="mt-2 text-sm text-muted">
            Altere a prioridade da ocorrência.
          </p>
        </div>

        {carregando && (
          <Carregando mensagem="Carregando dados da ocorrência..." />
        )}

        {!carregando && erro && (
          <div
            role="alert"
            className="rounded-card border border-line bg-white p-4 text-sm font-semibold text-red-600"
          >
            {erro}
          </div>
        )}

        {!carregando && ocorrencia && (
          <>
            <section className="rounded-card border border-line bg-white p-5 sm:p-8">
              <p className="text-xs font-bold uppercase tracking-wide text-muted">
                Ocorrência #{ocorrencia.id.slice(-6).toUpperCase()}
              </p>

              <h2 className="mt-2 text-xl font-extrabold text-ink">
                {ocorrencia.titulo}
              </h2>

              <p className="mt-2 text-sm text-muted">{ocorrencia.descricao}</p>
            </section>

            {mensagem && (
              <div
                role="status"
                className="rounded-card border border-line bg-note p-4 text-sm font-semibold text-note-fg"
              >
                {mensagem}
              </div>
            )}

            <GestaoForm
              prioridadeInicial={ocorrencia.prioridade}
              statusInicial={ocorrencia.status}
              responsavelInicial={ocorrencia.responsavel ?? ""}
              onSalvarAlteracoes={salvarAlteracoes}
            />

            {salvando && (
              <p role="status" className="text-sm text-muted">
                Salvando prioridade...
              </p>
            )}
          </>
        )}

        {!carregando && !ocorrencia && !erro && (
          <p className="text-sm text-muted">Ocorrência não encontrada.</p>
        )}
      </div>
    </AreaAutenticada>
  );
}

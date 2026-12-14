import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import { AreaAutenticada } from "../../identidade/area-autenticada";
import { Carregando } from "../../../shared/ui/estado-de-carga";
import { Button } from "../../../shared/ui/button";
import { buscarOcorrenciaPorId } from "../services/ocorrencias.api";

import type { OcorrenciaResumo } from "../types/ocorrencias.types";

export function OcorrenciaDetalhePage() {
  const { id } = useParams<{ id: string }>();

  const [ocorrencia, setOcorrencia] = useState<OcorrenciaResumo | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");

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

  return (
    <AreaAutenticada>
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
        <div>
          <Link
            to="/gestor/ocorrencias"
            className="text-sm font-bold text-brand hover:underline"
          >
            ← Voltar para ocorrências
          </Link>

          <h1 className="mt-4 text-3xl font-extrabold text-ink">
            Detalhes da ocorrência
          </h1>
        </div>

        {carregando && <Carregando mensagem="Carregando ocorrência..." />}

        {!carregando && erro && (
          <section className="rounded-card border border-line bg-white p-6">
            <p className="font-semibold text-ink">{erro}</p>
          </section>
        )}

        {!carregando && ocorrencia && (
          <section className="rounded-card border border-line bg-white p-6 sm:p-8">
            <p className="text-xs font-bold uppercase tracking-wide text-muted">
              Ocorrência #{ocorrencia.id.slice(-6).toUpperCase()}
            </p>

            <h2 className="mt-3 text-2xl font-extrabold text-ink">
              {ocorrencia.titulo}
            </h2>

            <p className="mt-3 text-sm leading-6 text-muted">
              {ocorrencia.descricao}
            </p>

            <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <p className="text-sm font-bold text-ink">Categoria</p>
                <p className="mt-1 text-sm text-muted">
                  {ocorrencia.categoria}
                </p>
              </div>

              <div>
                <p className="text-sm font-bold text-ink">Localização</p>
                <p className="mt-1 text-sm text-muted">
                  {ocorrencia.localizacao}
                </p>
              </div>

              <div>
                <p className="text-sm font-bold text-ink">Prioridade</p>
                <p className="mt-1 text-sm text-muted">
                  {ocorrencia.prioridade}
                </p>
              </div>

              <div>
                <p className="text-sm font-bold text-ink">Status</p>
                <p className="mt-1 text-sm text-muted">{ocorrencia.status}</p>
              </div>

              <div>
                <p className="text-sm font-bold text-ink">Solicitante</p>
                <p className="mt-1 text-sm text-muted">
                  {ocorrencia.solicitante}
                </p>
              </div>

              <div>
                <p className="text-sm font-bold text-ink">Responsável</p>
                <p className="mt-1 text-sm text-muted">
                  {ocorrencia.responsavel ?? "Não definido"}
                </p>
              </div>
            </div>

            <div className="mt-8 flex justify-end">
              <Link to={`/gestor/ocorrencias/${ocorrencia.id}/gestao`}>
                <Button>Gerenciar ocorrência</Button>
              </Link>
            </div>
          </section>
        )}
      </div>
    </AreaAutenticada>
  );
}

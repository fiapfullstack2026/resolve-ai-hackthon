import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { AreaAutenticada } from "../../identidade/area-autenticada";
import { useSessao } from "../../identidade/sessao-context";
import { Carregando } from "../../../shared/ui/estado-de-carga";
import { Comentarios } from "../../../shared/ocorrencias/comentarios";
import { CartaoLinhaDoTempo } from "../../../shared/ocorrencias/linha-do-tempo";
import { OcorrenciaHero } from "../../../shared/ocorrencias/ocorrencia-hero";

import {
  codigoDaOcorrencia,
  dataCompleta,
  linhaDoTempo,
} from "../../../shared/ocorrencias/ocorrencia.formato";
import type {
  PrioridadeOcorrencia,
  StatusOcorrencia,
} from "../../../shared/ocorrencias/ocorrencia.types";
import { GestaoForm } from "../components/gestao-form";
import {
  atribuirResponsavelOcorrencia,
  atualizarStatusOcorrencia,
  buscarAndamento,
  atualizarPrioridadeOcorrencia,
  buscarOcorrenciaPorId,
  GESTORES_SIMULADOS,
} from "../services/ocorrencias.api";
import { validarMudanca } from "../status";

import type { OcorrenciaResumo } from "../types/ocorrencias.types";

export function OcorrenciaDetalhePage() {
  const { id } = useParams<{ id: string }>();
  const { sessao } = useSessao();
  const usuarioId = sessao?.usuario.id ?? "";

  const [ocorrencia, setOcorrencia] = useState<OcorrenciaResumo | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState("");
  const navigate = useNavigate();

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

  async function salvarAlteracoes(
    prioridade: PrioridadeOcorrencia,
    status: StatusOcorrencia,
    responsavel: string,
    observacao: string,
    solucao: string,
  ) {
    if (!id || !ocorrencia || salvando) return;
    const anterior = ocorrencia.status;
    if (status !== anterior) {
      const erro = validarMudanca(anterior, status, observacao, solucao);
      if (erro) {
        setAviso(erro);
        return;
      }
    }
    setSalvando(true);
    setAviso("");
    try {
      let atualizada = await atualizarPrioridadeOcorrencia(id, prioridade);
      if (responsavel && responsavel !== atualizada.responsavel) {
        atualizada = await atribuirResponsavelOcorrencia(id, responsavel);
      }
      if (status !== anterior) {
        atualizada = await atualizarStatusOcorrencia(
          id,
          anterior,
          status,
          observacao,
          solucao,
          usuarioId,
        );
      }
      setOcorrencia({ ...atualizada });
      setAviso("Alterações salvas.");
      navigate("/gestor/ocorrencias");
    } catch {
      setAviso("Não foi possível salvar tudo. Tente novamente.");
    } finally {
      setSalvando(false);
    }
  }

  const detalhe = ocorrencia && {
    ...ocorrencia,
    ...buscarAndamento(ocorrencia.id),
    avaliacao: null,
    comentarios: [],
  };

  return (
    <AreaAutenticada>
      <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-6">
        <div>
          <Link
            to="/gestor/ocorrencias"
            className="text-sm font-bold text-brand hover:underline"
          >
            ← Voltar para ocorrências
          </Link>

          <h1 className="mt-4 text-3xl font-extrabold text-ink">
            Ocorrência {id && codigoDaOcorrencia(id)}
          </h1>
          <p className="mt-1 text-sm text-muted">
            Acompanhe o andamento e atualize a ocorrência.
          </p>
        </div>

        {carregando && <Carregando mensagem="Carregando ocorrência..." />}

        {!carregando && erro && (
          <section className="rounded-card border border-line bg-white p-6">
            <p className="font-semibold text-ink">{erro}</p>
          </section>
        )}

        {!carregando && detalhe && (
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
            <div className="flex flex-col gap-[18px]">
              <OcorrenciaHero
                ocorrencia={detalhe}
                comDescricao
                info={
                  <p>
                    {detalhe.categoria} · {detalhe.localizacao} · Aberta por{" "}
                    {detalhe.solicitante} em {dataCompleta(detalhe.createdAt)}
                  </p>
                }
              />

              <GestaoForm
                key={`${detalhe.id}-${detalhe.updatedAt}`}
                prioridadeInicial={detalhe.prioridade}
                statusInicial={detalhe.status}
                responsavelInicial={detalhe.responsavel ?? ""}
                responsaveis={GESTORES_SIMULADOS}
                onSalvarAlteracoes={salvarAlteracoes}
              />

              {(salvando || aviso) && (
                <p role="status" className="text-sm font-semibold text-ink">
                  {salvando ? "Salvando..." : aviso}
                </p>
              )}

              {detalhe.solucao && (
                <section className="rounded-card border border-line bg-white p-6">
                  <h2 className="text-lg font-extrabold text-ink">
                    Solução aplicada
                  </h2>
                  <p className="mt-2 whitespace-pre-line text-ink">
                    {detalhe.solucao}
                  </p>
                </section>
              )}

              <Comentarios ocorrencia={detalhe} />
            </div>

            <CartaoLinhaDoTempo
              titulo={`Andamento do ${codigoDaOcorrencia(detalhe.id)}`}
              itens={linhaDoTempo(detalhe, { usuarioId }).filter(
                (item) => !item.pendente || item.meta === "Próxima etapa",
              )}
            />
          </div>
        )}
      </div>
    </AreaAutenticada>
  );
}

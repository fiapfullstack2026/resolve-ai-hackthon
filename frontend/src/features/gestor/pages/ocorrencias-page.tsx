import { useEffect, useState } from "react";

import { AreaAutenticada } from "../../identidade/area-autenticada";
import { Button } from "../../../shared/ui/button";

import {
  listarOcorrencias,
  listarCategorias,
} from "../services/ocorrencias.api";

import { OcorrenciasFiltros } from "../components/ocorrencias-filtros";
import { OcorrenciasTabela } from "../components/ocorrencias-tabela";
import { OcorrenciasPaginacao } from "../components/ocorrencias-paginacao";

import type {
  FiltrosOcorrencias,
  PaginaOcorrencias,
} from "../types/ocorrencias.types";

const FILTROS_INICIAIS: FiltrosOcorrencias = {
  page: 1,
  limit: 5,
};

const categorias = listarCategorias();

export function OcorrenciasPage() {
  const [filtros, setFiltros] = useState<FiltrosOcorrencias>(FILTROS_INICIAIS);

  const [dados, setDados] = useState<PaginaOcorrencias | null>(null);

  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [tentativa, setTentativa] = useState(0);

  const [ocorrenciaSelecionada, setOcorrenciaSelecionada] = useState<
    string | null
  >(null);

  useEffect(() => {
    let ativo = true;

    async function carregarOcorrencias() {
      setCarregando(true);
      setErro(null);

      try {
        const resposta = await listarOcorrencias(filtros);

        if (ativo) {
          setDados(resposta);
        }
      } catch {
        if (ativo) {
          setErro("Não foi possível carregar as ocorrências.");
        }
      } finally {
        if (ativo) {
          setCarregando(false);
        }
      }
    }

    void carregarOcorrencias();

    return () => {
      ativo = false;
    };
  }, [filtros, tentativa]);

  function alterarPagina(page: number) {
    setFiltros((anteriores) => ({
      ...anteriores,
      page,
    }));
  }

  function selecionarOcorrencia(id: string) {
    // Integração com o detalhe compartilhado pendente da issue #8.
    setOcorrenciaSelecionada(id);
  }

  return (
    <AreaAutenticada>
      <section className="mx-auto flex w-full max-w-[1200px] flex-col gap-4">
        {/* Cabeçalho */}
        <header>
          <h1 className="text-[30px] font-extrabold text-ink">
            Painel do gestor
          </h1>

          <p className="text-base font-normal text-muted">
            Acompanhe e priorize as ocorrências do condomínio.
          </p>
        </header>

        {/* Filtros */}
        <OcorrenciasFiltros
          filtros={filtros}
          categorias={categorias}
          onChange={setFiltros}
        />

        {/* Resultados */}
        <div className="flex flex-col gap-3" aria-busy={carregando}>
          {carregando ? (
            <div
              role="status"
              className="flex min-h-40 flex-col items-center justify-center gap-3 rounded-2xl border border-line bg-white p-6"
            >
              <span
                aria-hidden="true"
                className="h-6 w-6 animate-spin rounded-full border-2 border-line border-t-brand"
              />

              <p className="text-sm text-muted">Carregando ocorrências...</p>
            </div>
          ) : erro ? (
            <div
              role="alert"
              className="flex min-h-40 flex-col items-center justify-center gap-3 rounded-2xl border border-line bg-white p-6 text-center"
            >
              <p className="text-sm font-bold text-brand">{erro}</p>

              <Button
                className="!h-9 !px-4 !text-sm"
                onClick={() => setTentativa((valor) => valor + 1)}
              >
                Tentar novamente
              </Button>
            </div>
          ) : dados && dados.items.length === 0 ? (
            <div className="flex min-h-40 flex-col items-center justify-center gap-2 rounded-2xl border border-line bg-white p-6 text-center">
              <h2 className="text-base font-bold text-ink">
                Nenhuma ocorrência encontrada
              </h2>

              <p className="text-sm text-muted">
                Tente alterar os filtros selecionados.
              </p>

              <Button
                variant="outline"
                className="mt-2 !h-9 !px-4 !text-sm"
                onClick={() => {
                  setFiltros({ ...FILTROS_INICIAIS });
                  setOcorrenciaSelecionada(null);
                }}
              >
                Limpar filtros
              </Button>
            </div>
          ) : dados ? (
            <>
              <OcorrenciasTabela
                ocorrencias={dados.items}
                onSelecionar={selecionarOcorrencia}
              />

              <OcorrenciasPaginacao
                page={dados.page}
                limit={dados.limit}
                total={dados.total}
                onChange={alterarPagina}
              />
            </>
          ) : null}
        </div>

        {/* Detalhe temporário */}
        {ocorrenciaSelecionada && (
          <div
            role="status"
            className="rounded-xl bg-note px-4 py-3 text-sm text-note-fg"
          >
            Ocorrência selecionada. A visualização do detalhe será integrada com
            a issue #8.
          </div>
        )}
      </section>
    </AreaAutenticada>
  );
}

import { useState } from "react";

import { SelectField } from "../../../shared/ui/select-field";
import { TextAreaField } from "../../../shared/ui/text-area-field";
import { Button } from "../../../shared/ui/button";

import type {
  PrioridadeOcorrencia,
  StatusOcorrencia,
} from "../../../shared/ocorrencias/ocorrencia.types";

const PRIORIDADES: Record<PrioridadeOcorrencia, string> = {
  BAIXA: "Baixa",
  MEDIA: "Média",
  ALTA: "Alta",
};

const STATUS: Record<StatusOcorrencia, string> = {
  ABERTA: "Aberta",
  EM_ANALISE: "Em análise",
  EM_ATENDIMENTO: "Em atendimento",
  RESOLVIDA: "Resolvida",
  CANCELADA: "Cancelada",
};

type GestaoFormProps = {
  prioridadeInicial: PrioridadeOcorrencia;
  statusInicial: StatusOcorrencia;
  responsavelInicial?: string;
  responsaveis?: string[];
  onSalvarAlteracoes: (
    prioridade: PrioridadeOcorrencia,
    status: StatusOcorrencia,
  ) => void;
};

export function GestaoForm({
  prioridadeInicial,
  statusInicial,
  responsavelInicial = "",
  responsaveis = [],
  onSalvarAlteracoes,
}: GestaoFormProps) {
  const [prioridade, setPrioridade] =
    useState<PrioridadeOcorrencia>(prioridadeInicial);

  const [status, setStatus] = useState<StatusOcorrencia>(statusInicial);

  const [responsavel] = useState(responsavelInicial);
  const [observacao, setObservacao] = useState("");
  const [solucao, setSolucao] = useState("");

  function salvar(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSalvarAlteracoes(prioridade, status);
  }

  return (
    <section className="w-full rounded-card border border-line bg-white p-5 sm:p-8">
      <header className="mb-7">
        <h2 className="text-2xl font-extrabold text-ink">
          Gestão da ocorrência
        </h2>
      </header>

      <form onSubmit={salvar} className="flex flex-col gap-6">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <SelectField
            label="Status"
            options={Object.values(STATUS)}
            value={STATUS[status]}
            onChange={(event) => {
              const selecionado = Object.entries(STATUS).find(
                ([, rotulo]) => rotulo === event.target.value,
              );

              if (selecionado) {
                setStatus(selecionado[0] as StatusOcorrencia);
              }
            }}
          />

          <SelectField
            label="Prioridade"
            options={Object.values(PRIORIDADES)}
            value={PRIORIDADES[prioridade]}
            onChange={(event) => {
              const selecionada = Object.entries(PRIORIDADES).find(
                ([, rotulo]) => rotulo === event.target.value,
              );

              if (selecionada) {
                setPrioridade(selecionada[0] as PrioridadeOcorrencia);
              }
            }}
          />

          <SelectField
            label="Responsável"
            options={responsaveis}
            value={responsavel}
            placeholder="Selecione um responsável"
            disabled
          />
        </div>

        <TextAreaField
          label="Observação da alteração"
          placeholder="O que mudou e por quê? Fica registrado no histórico"
          value={observacao}
          onChange={(event) => setObservacao(event.target.value)}
        />

        <TextAreaField
          label="Solução aplicada"
          placeholder="Descreva a solução"
          value={solucao}
          onChange={(event) => setSolucao(event.target.value)}
        />

        <div className="flex justify-end">
          <Button type="submit">Salvar alterações</Button>
        </div>
      </form>
    </section>
  );
}

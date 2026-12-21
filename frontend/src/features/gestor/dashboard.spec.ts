import { describe, expect, it } from "vitest";
import { calcularDashboard } from "./dashboard";

describe("indicadores do gestor", () => {
  it("preenche com zero os grupos sem ocorrências", () => {
    const vazio = calcularDashboard([]);
    expect(vazio.total).toBe(0);
    expect(Object.values(vazio.porStatus)).toEqual([0, 0, 0, 0, 0]);
    expect(Object.values(vazio.porPrioridade)).toEqual([0, 0, 0]);
  });

  it("conta por status e prioridade", () => {
    const resultado = calcularDashboard([
      { status: "ABERTA", prioridade: "ALTA" },
      { status: "ABERTA", prioridade: "BAIXA" },
    ]);
    expect(resultado.porStatus.ABERTA).toBe(2);
    expect(resultado.porPrioridade.ALTA).toBe(1);
  });
});

import { describe, expect, it } from "vitest";
import { proximosStatus, validarMudanca } from "./status";

describe("mudança de status", () => {
  it("segue o fluxo e permite cancelar", () => {
    expect(proximosStatus("ABERTA")).toEqual(["EM_ANALISE", "CANCELADA"]);
    expect(proximosStatus("EM_ANALISE")).toContain("CANCELADA");
    expect(proximosStatus("EM_ATENDIMENTO")).toContain("RESOLVIDA");
  });

  it("não muda estados finais nem pula etapas", () => {
    expect(proximosStatus("RESOLVIDA")).toEqual([]);
    expect(proximosStatus("CANCELADA")).toEqual([]);
    expect(validarMudanca("ABERTA", "RESOLVIDA", "ok", "ok")).not.toBeNull();
  });

  it("exige observação e, ao resolver, solução", () => {
    expect(validarMudanca("ABERTA", "EM_ANALISE", " ", "")).not.toBeNull();
    expect(
      validarMudanca("EM_ATENDIMENTO", "RESOLVIDA", "ok", ""),
    ).not.toBeNull();
    expect(
      validarMudanca("EM_ATENDIMENTO", "RESOLVIDA", "ok", "feito"),
    ).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { etapasDisponiveis, precisaPesar, producaoSchema, voltaEtapa, voltaParaAntesDaConferencia } from "./producao";

describe("etapas da produção", () => {
  it("oferece somente a etapa seguinte e as anteriores", () => {
    expect(etapasDisponiveis("pedido")).toEqual(["producao"]);
    expect(etapasDisponiveis("acabamento")).toEqual(["pronta", "producao", "pedido"]);
    expect(etapasDisponiveis("entregue")).toEqual(["pronta", "acabamento", "producao", "pedido"]);
    expect(voltaEtapa("entregue", "pronta")).toBe(true);
  });

  it("pede peso apenas na conclusão ou entrega de peça que ainda não foi pesada", () => {
    expect(precisaPesar("acabamento", null)).toBe(false);
    expect(precisaPesar("pronta", null)).toBe(true);
    expect(precisaPesar("entregue", null)).toBe(true);
    expect(precisaPesar("entregue", 3.2)).toBe(false);
    expect(voltaParaAntesDaConferencia("pronta")).toBe(false);
    expect(voltaParaAntesDaConferencia("acabamento")).toBe(true);
  });

  it("valida o peso e mantém ajuste e notas separados", () => {
    expect(producaoSchema.safeParse({
      acao: "simular", atual: "acabamento", gramas: 0,
    }).success).toBe(false);
    expect(producaoSchema.safeParse({
      acao: "simular", atual: "acabamento", gramas: 3.221,
    }).success).toBe(false);
    expect(producaoSchema.parse({
      acao: "mover", atual: "acabamento", destino: "pronta",
      peso: { gramas: 3.2, ajuste: -10, motivo: "  Conferência  " },
    })).toMatchObject({ peso: { gramas: 3.2, ajuste: -10, motivo: "Conferência" } });
  });

  it("dispensa a pesagem na entrega de estoque e mantém a conferência se a peça voltar à fabricação", () => {
    expect(precisaPesar("entregue", null, true)).toBe(false);
    expect(precisaPesar("pronta", null, true)).toBe(true);
  });
});

import { describe, expect, it } from "vitest";
import { interpretarTelas, rotaInicial, temTela } from "./acesso";

describe("permissões por tela", () => {
  it("mantém o acesso padrão para um funcionário anterior à migração", () => {
    expect(interpretarTelas(null)).toEqual(["dashboard", "calculadora", "vendas", "historico", "producao", "lembretes"]);
  });

  it("permite conceder cada cadastro individualmente", () => {
    const telas = interpretarTelas('["pronta-entrega"]');
    expect(rotaInicial({ telas })).toBe("/pronta-entrega");
    expect(temTela({ telas }, "clientes")).toBe(false);
    expect(temTela({ telas }, "produtos")).toBe(false);
  });

  it("distingue nenhuma tela do acesso padrão e separa vendas do histórico", () => {
    const telas = interpretarTelas('["historico","historico","equipe"]');
    expect(telas).toEqual(["historico"]);
    expect(temTela({ telas }, "vendas")).toBe(false);
    expect(rotaInicial({ telas })).toBe("/vendas/historico");
    expect(rotaInicial({ telas: interpretarTelas("[]") })).toBe("/conta");
    expect(interpretarTelas("{malformado")).toEqual([]);
  });
});

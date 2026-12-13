import { describe, expect, it } from "vitest";
import { limiteAcessos, mensagemLimite, planosAcessos } from "./planos";

describe("limites por plano", () => {
  it.each(planosAcessos)("mantém três vagas no teste e respeita o plano ativo de %i", plano => {
    expect(limiteAcessos("trial", plano)).toBe(3);
    expect(limiteAcessos("ativa", plano)).toBe(plano);
  });

  it("informa a ocupação no singular e no plural", () => {
    expect(mensagemLimite(1, 1)).toContain("1 de 1 acesso em uso");
    expect(mensagemLimite(5, 5)).toContain("5 de 5 acessos em uso");
  });
});

import { describe, expect, it } from "vitest";
import { dataDaLoja, mesVigente, secaoDaVenda } from "./periodo-vendas";

describe("período das vendas em São Paulo", () => {
  it("mantém o dia e o mês anteriores até a meia-noite local", () => {
    const antes = new Date("2027-01-01T02:59:59Z");
    const depois = new Date("2027-01-01T03:00:00Z");
    expect(dataDaLoja(antes)).toBe("2026-12-31");
    expect(dataDaLoja(depois)).toBe("2027-01-01");
    expect(mesVigente(antes)).toMatchObject({ inicio: "2026-12-01", fim: "2027-01-01" });
  });

  it("inclui o primeiro dia e manda os demais meses para o histórico", () => {
    const periodo = mesVigente(new Date("2026-12-15T15:00:00Z"));
    expect(secaoDaVenda("2026-11-30", periodo)).toBe("historico");
    expect(secaoDaVenda("2026-12-01", periodo)).toBe("vendas");
    expect(secaoDaVenda("2026-12-31", periodo)).toBe("vendas");
    expect(secaoDaVenda("2027-01-01", periodo)).toBe("historico");
  });
});

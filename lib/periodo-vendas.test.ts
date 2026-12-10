import { describe, expect, it } from "vitest";
import { dataDaLoja, filtroHistorico, mesVigente, secaoDaVenda } from "./periodo-vendas";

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

describe("filtros do histórico", () => {
  const agora = new Date("2027-01-01T02:59:59Z");

  it("usa Outros meses para links antigos e aceita Todo o período", () => {
    expect(filtroHistorico({ q: "anel" }, agora).query.periodo).toBe("outros-meses");
    expect(filtroHistorico({ periodo: "toString" }, agora).query.periodo).toBe("outros-meses");
    expect(filtroHistorico({ periodo: "todo-periodo" }, agora)).toMatchObject({
      intervalo: undefined, erro: undefined,
    });
  });

  it("usa meses do calendário de São Paulo, inclusive na virada do ano", () => {
    expect(filtroHistorico({ periodo: "este-mes" }, agora).intervalo).toEqual({
      inicio: "2026-12-01", fim: "2026-12-31",
    });
    expect(filtroHistorico({ periodo: "mes-passado" }, new Date("2027-01-01T03:00:00Z")).intervalo).toEqual({
      inicio: "2026-12-01", fim: "2026-12-31",
    });
  });

  it.each([
    ["30-dias", "2026-12-02"],
    ["90-dias", "2026-10-03"],
  ])("conta o dia de hoje nos últimos %s", (periodo, inicio) => {
    expect(filtroHistorico({ periodo }, agora).intervalo).toEqual({ inicio, fim: "2026-12-31" });
  });

  it("aceita os dois limites inclusivos, inclusive um único dia bissexto", () => {
    const datas = { inicio: "2028-02-29", fim: "2028-02-29" };
    expect(filtroHistorico({ periodo: "personalizado", ...datas }, agora).intervalo).toEqual(datas);
  });

  it.each([
    { inicio: "2026-12-31" },
    { inicio: "2026-02-29", fim: "2026-03-01" },
    { inicio: "2026-12-31", fim: "2026-12-30" },
    { inicio: ["2026-12-29", "2026-12-31"], fim: "2026-12-31" },
  ])("rejeita intervalo personalizado inválido %#", datas => {
    const resultado = filtroHistorico({ periodo: "personalizado", ...datas }, agora);
    expect(resultado.intervalo).toBeUndefined();
    expect(resultado.erro).toBeDefined();
  });
});

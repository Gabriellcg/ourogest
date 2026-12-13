import { describe, expect, it } from "vitest";
import { calcularEstimativa, densidadeReferencia, quilates } from "./calculo";
import { lerDecimal } from "./formatacao";

const material = { quilate: 18, densidade: 15, cotacao: 800, maoDeObra: 150 };

describe("calculadora de peças", () => {
  it("calcula o peso de uma aliança pela diferença entre os cilindros", () => {
    const result = calcularEstimativa({
      ...material, formato: "alianca", diametroInterno: 18, largura: 5, espessura: 1.5,
    });
    expect("estimativa" in result && result.estimativa.gramas).toBeCloseTo(6.891869, 5);
  });

  it("estima o preço de uma chapa usando o quilate e soma a mão de obra", () => {
    expect(calcularEstimativa({
      ...material, formato: "chapa", comprimento: 20, largura: 10, espessura: 1,
    })).toEqual({
      estimativa: { gramas: 3, densidade: 15, precoPorGrama: 600, metal: 1800, maoDeObra: 150, total: 1950 },
    });
  });

  it("usa a área circular ao calcular o peso de um fio", () => {
    const result = calcularEstimativa({
      ...material, formato: "fio", diametro: 2, comprimento: 100,
    });
    expect("estimativa" in result && result.estimativa.gramas).toBeCloseTo(4.712389, 6);
  });

  it("arredonda os valores em centavos e aceita mão de obra igual a zero", () => {
    const result = calcularEstimativa({
      formato: "chapa", comprimento: 10, largura: 10, espessura: 1,
      quilate: 14, densidade: 13, cotacao: 640.01, maoDeObra: 0,
    });
    expect(result).toMatchObject({ estimativa: { precoPorGrama: 373.34, metal: 485.34, total: 485.34 } });
  });

  it("sugere densidades crescentes até a referência de 19,32 para ouro puro", () => {
    const densidades = quilates.map(densidadeReferencia);
    expect(new Set(densidades).size).toBe(quilates.length);
    expect(densidades).toEqual(densidades.toSorted((a, b) => a - b));
    expect(densidadeReferencia(24)).toBe(19.32);
  });

  it.each([
    { comprimento: 0 },
    { largura: -1 },
    { espessura: NaN },
    { densidade: 0 },
    { quilate: 16 },
    { maoDeObra: 1.001 },
    { comprimento: Number.MAX_VALUE, largura: 10 },
  ])("rejeita entrada inválida %j", entrada => {
    expect(calcularEstimativa({
      ...material, formato: "chapa", comprimento: 20, largura: 10, espessura: 1, ...entrada,
    })).toHaveProperty("erro");
  });
});

describe("entrada decimal", () => {
  it("aceita vírgula ou ponto e distingue zero de um campo ausente", () => {
    expect(lerDecimal(" 1,5 ")).toBe(1.5);
    expect(lerDecimal("1.5")).toBe(1.5);
    expect(lerDecimal(",5")).toBe(0.5);
    expect(lerDecimal("0")).toBe(0);
    expect(lerDecimal(null)).toBeNaN();
    expect(lerDecimal("1.234,56")).toBeNaN();
  });
});

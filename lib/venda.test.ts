import { describe, expect, it } from "vitest";
import { vendaSchema } from "./venda";

const venda = {
  cliente: { tipo: "novo", nome: "Cliente de teste" },
  descricao: "Aliança em ouro",
  quilate: 18,
  gramas: 3,
  valor: 250.01,
};

describe("condições de pagamento na venda", () => {
  it("exige a forma de pagamento ao registrar uma venda recebida à vista", () => {
    expect(vendaSchema.safeParse({ ...venda, pagamento: { modalidade: "avista", forma: "pix" } }).success)
      .toBe(true);
    expect(vendaSchema.safeParse({ ...venda, pagamento: { modalidade: "avista" } }).success)
      .toBe(false);
  });

  it("exige uma entrada positiva e menor que o total na modalidade com restante na entrega", () => {
    const entrada = (valor: number) => vendaSchema.safeParse({
      ...venda, pagamento: { modalidade: "entrada_restante", entrada: valor },
    }).success;

    expect(entrada(0)).toBe(false);
    expect(entrada(50)).toBe(true);
    expect(entrada(venda.valor)).toBe(false);
  });

  it("aceita diferenças de centavos que geram parcelas positivas", () => {
    expect(vendaSchema.safeParse({
      ...venda, pagamento: { modalidade: "parcelado", entrada: 0, numero: 3 },
    }).success).toBe(true);
  });

  it("rejeita um parcelamento que deixaria a última parcela sem valor", () => {
    const result = vendaSchema.safeParse({
      ...venda, valor: 100.06, pagamento: { modalidade: "parcelado", entrada: 100, numero: 4 },
    });
    expect(result.error?.issues[0]?.path).toEqual(["pagamento", "numero"]);
  });

  it("rejeita uma data de vencimento inexistente", () => {
    expect(vendaSchema.safeParse({
      ...venda, pagamento: { modalidade: "parcelado", entrada: 0, numero: 2, primeiroVencimento: "2026-02-30" },
    }).success).toBe(false);
  });
});

describe("produto na venda", () => {
  const avista = { ...venda, pagamento: { modalidade: "avista", forma: "pix" } };

  it("mantém a peça avulsa e aceita os dois tipos de produto", () => {
    expect(vendaSchema.safeParse(avista).success).toBe(true);
    for (const origem of ["fabricacao", "pronta_entrega"]) {
      expect(vendaSchema.safeParse({ ...avista, produto: { id: 12, origem } }).success).toBe(true);
    }
  });

  it("valida o produto e a identificação da tentativa", () => {
    expect(vendaSchema.safeParse({ ...avista, produto: { id: 0, origem: "pronta_entrega" } }).success).toBe(false);
    expect(vendaSchema.safeParse({
      ...avista, produto: { id: 12, origem: "pronta_entrega", requisicao: "tentativa-invalida" },
    }).success).toBe(false);
  });
});

import { z } from "zod";

export const quilates = [10, 14, 18, 22, 24] as const;
export type Quilate = (typeof quilates)[number];

const dimensao = z.number({ error: "Informe todas as medidas da peça." })
  .positive("As medidas da peça devem ser maiores que zero.");

const material = {
  quilate: z.literal(quilates, { error: "Selecione um quilate válido." }),
  densidade: z.number({ error: "Informe a densidade da liga." })
    .positive("A densidade deve ser maior que zero."),
  cotacao: z.number().min(0).max(99_999_999.99),
  maoDeObra: z.number({ error: "Informe o valor da mão de obra." })
    .nonnegative("A mão de obra deve ser igual ou superior a zero.")
    .max(99_999_999.99, "O valor da mão de obra é muito alto.")
    .multipleOf(0.01, "Use até duas casas decimais para a mão de obra."),
};

const entrada = z.discriminatedUnion("formato", [
  z.object({
    ...material,
    formato: z.literal("alianca"),
    diametroInterno: dimensao,
    largura: dimensao,
    espessura: dimensao,
  }),
  z.object({
    ...material,
    formato: z.literal("chapa"),
    comprimento: dimensao,
    largura: dimensao,
    espessura: dimensao,
  }),
  z.object({
    ...material,
    formato: z.literal("fio"),
    comprimento: dimensao,
    diametro: dimensao,
  }),
]);

type Peca = z.infer<typeof entrada>;
export type Formato = Peca["formato"];

export interface Estimativa {
  gramas: number;
  densidade: number;
  precoPorGrama: number;
  metal: number;
  maoDeObra: number;
  total: number;
}

function volumeEmMm3(peca: Peca): number {
  switch (peca.formato) {
    case "alianca":
      return Math.PI * peca.largura * peca.espessura * (peca.diametroInterno + peca.espessura);
    case "chapa":
      return peca.comprimento * peca.largura * peca.espessura;
    case "fio":
      return Math.PI * (peca.diametro / 2) ** 2 * peca.comprimento;
  }
}

export function densidadeReferencia(quilate: Quilate): number {
  const fracaoOuro = quilate / 24;
  const fracaoPrataOuCobre = (1 - fracaoOuro) / 2;
  // Volumes aditivos, com partes iguais em massa de prata e cobre na fração sem ouro.
  const densidade = 1 / (fracaoOuro / 19.32 + fracaoPrataOuCobre / 10.49 + fracaoPrataOuCobre / 8.96);
  return Math.round(densidade * 100) / 100;
}

export function precoGramaQuilate(cotacao: number, quilate: Quilate): number {
  const cotacaoCentavos = Math.round(cotacao * 100);
  return Math.round((cotacaoCentavos * quilate) / 24) / 100;
}

export function calcularEstimativa(dados: unknown): { estimativa: Estimativa } | { erro: string } {
  const validacao = entrada.safeParse(dados);
  if (!validacao.success) {
    return { erro: validacao.error.issues[0]?.message ?? "Confira os dados da peça." };
  }

  const peca = validacao.data;
  const gramas = (volumeEmMm3(peca) / 1000) * peca.densidade;
  const precoPorGrama = precoGramaQuilate(peca.cotacao, peca.quilate);
  const metalCentavos = Math.round(gramas * Math.round(precoPorGrama * 100));
  const maoDeObraCentavos = Math.round(peca.maoDeObra * 100);
  const totalCentavos = metalCentavos + maoDeObraCentavos;

  if (!Number.isFinite(gramas) || !Number.isSafeInteger(totalCentavos)) {
    return { erro: "As medidas ou os valores informados excedem o limite do cálculo." };
  }

  return {
    estimativa: {
      gramas,
      densidade: peca.densidade,
      precoPorGrama,
      metal: metalCentavos / 100,
      maoDeObra: maoDeObraCentavos / 100,
      total: totalCentavos / 100,
    },
  };
}

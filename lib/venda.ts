import { z } from "zod";
import { quilates } from "./calculo";

export const formasPagamento = {
  pix: "Pix",
  dinheiro: "Dinheiro",
  cartao_debito: "Cartão de débito",
  cartao_credito: "Cartão de crédito",
  transferencia: "Transferência",
} as const;

export const modalidades = {
  avista: "À vista",
  entrada_restante: "Entrada e restante na entrega",
  parcelado: "Parcelado",
} as const;

export const origensProduto = {
  fabricacao: "Para fabricação",
  pronta_entrega: "Pronta entrega",
} as const;

export const etiquetasEtapa = {
  pedido: "Pedido",
  producao: "Produção",
  acabamento: "Acabamento",
  pronta: "Pronta",
  entregue: "Entregue",
} as const;

export const etiquetasPagamento = {
  pago: "Pago",
  parcial: "Parcial",
  em_aberto: "Em aberto",
  atrasado: "Atrasado",
} as const;

export type FormaPagamento = keyof typeof formasPagamento;
export type Modalidade = keyof typeof modalidades;
export type Etapa = keyof typeof etiquetasEtapa;
export type EstadoPagamento = keyof typeof etiquetasPagamento;
export type OrigemProduto = keyof typeof origensProduto;

const valorMaximo = 9_999_999_999.99;
export const maximoParcelas = 60;
const valorMonetario = z.number({ error: "Informe um valor válido." })
  .min(0, "Informe um valor igual ou superior a zero.")
  .max(valorMaximo, "O valor informado excede o limite.")
  .multipleOf(0.01, "Use até duas casas decimais nos valores.");

const clienteSchema = z.discriminatedUnion("tipo", [
  z.object({ tipo: z.literal("existente"), id: z.number().int().positive("Selecione um cliente.") }),
  z.object({
    tipo: z.literal("novo"),
    nome: z.string().trim().min(2, "Informe o nome do cliente.").max(150),
    telefone: z.string().trim().max(30).optional(),
  }),
]);

export const pagamentoSchema = z.object({
  forma: z.enum([
    "pix", "dinheiro", "cartao_debito", "cartao_credito", "transferencia",
  ], { error: "Selecione a forma de pagamento." }),
});

export const vendaSchema = z.object({
  cliente: clienteSchema,
  produto: z.object({
    id: z.int().positive("Selecione um produto."),
    origem: z.enum(Object.keys(origensProduto) as OrigemProduto[], { error: "Selecione a origem do produto." }),
    requisicao: z.uuid({ version: "v4", error: "A identificação da venda é inválida." }).optional(),
  }).optional(),
  descricao: z.string().trim().min(2, "Informe a descrição da peça.").max(200),
  quilate: z.literal(quilates, { error: "Selecione um quilate válido." }),
  gramas: z.number({ error: "Informe um peso válido." }).nonnegative()
    .max(999_999.99, "O peso informado excede o limite.")
    .multipleOf(0.01, "Use até duas casas decimais no peso."),
  valor: valorMonetario.positive("O valor da venda deve ser maior que zero."),
  pagamento: z.discriminatedUnion("modalidade", [
    pagamentoSchema.extend({ modalidade: z.literal("avista") }),
    z.object({
      modalidade: z.literal("entrada_restante"),
      entrada: valorMonetario.positive("Informe o valor da entrada."),
    }),
    z.object({
      modalidade: z.literal("parcelado"),
      entrada: valorMonetario,
      numero: z.number({ error: "Informe a quantidade de parcelas." })
        .int("Informe uma quantidade inteira de parcelas.")
        .min(1, "Informe pelo menos uma parcela.")
        .max(maximoParcelas, `O limite é de ${maximoParcelas} parcelas.`),
      primeiroVencimento: z.iso.date({ error: "Informe uma data válida para o primeiro vencimento." }).optional(),
    }),
  ]),
}).superRefine(({ valor, pagamento }, ctx) => {
  if (pagamento.modalidade === "avista") return;

  const saldoEmCentavos = Math.round(valor * 100) - Math.round(pagamento.entrada * 100);
  if (saldoEmCentavos <= 0) {
    ctx.addIssue({
      code: "custom", path: ["pagamento", "entrada"],
      message: "A entrada deve ser menor que o valor da venda.",
    });
    return;
  }

  if (pagamento.modalidade === "parcelado") {
    // A procedure arredonda as parcelas iniciais e coloca os centavos restantes na última.
    const centavosPorParcela = Math.round(saldoEmCentavos / pagamento.numero);
    const ultimaParcela = saldoEmCentavos - centavosPorParcela * (pagamento.numero - 1);
    if (centavosPorParcela < 1 || ultimaParcela < 1) {
      ctx.addIssue({
        code: "custom", path: ["pagamento", "numero"],
        message: "Reduza a quantidade de parcelas ou a entrada para que todas as parcelas tenham valor positivo.",
      });
    }
  }
});

export type NovaVenda = z.infer<typeof vendaSchema>;

export function idNumerico(valor: string): number | null {
  if (!/^\d+$/.test(valor)) return null;
  const numero = Number(valor);
  return Number.isSafeInteger(numero) && numero > 0 ? numero : null;
}

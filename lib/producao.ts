import { z } from "zod";
import { etiquetasEtapa, type Etapa } from "./venda";

export const etapas = Object.keys(etiquetasEtapa) as Etapa[];
export const valorMaximoVenda = 9_999_999_999.99;
const etapaSchema = z.enum(etapas, { error: "Selecione uma etapa válida." });

const gramasSchema = z.number({ error: "Informe o peso final da peça." })
  .positive("O peso final deve ser maior que zero.")
  .max(999_999.99, "O peso final excede o limite.")
  .multipleOf(0.01, "Use até duas casas decimais para o peso.");

const motivoSchema = z.string().trim().max(500, "O motivo deve ter até 500 caracteres.").optional();

export const producaoSchema = z.discriminatedUnion("acao", [
  z.object({ acao: z.literal("simular"), atual: etapaSchema, gramas: gramasSchema }),
  z.object({
    acao: z.literal("mover"),
    atual: etapaSchema,
    destino: etapaSchema,
    motivo: motivoSchema,
    peso: z.object({
      gramas: gramasSchema,
      ajuste: z.number().min(-valorMaximoVenda).max(valorMaximoVenda).multipleOf(0.01),
      motivo: motivoSchema,
    }).optional(),
  }),
]);

export type Movimento = Extract<z.infer<typeof producaoSchema>, { acao: "mover" }>;

export interface PreviaPeso {
  diferenca: number | null;
  dentroDaTolerancia: boolean | null;
  sugestao: number;
  restricao?: string;
}

export function etapasDisponiveis(atual: Etapa): Etapa[] {
  const indice = etapas.indexOf(atual);
  return [...etapas.slice(indice + 1, indice + 2), ...etapas.slice(0, indice).reverse()];
}

export function voltaEtapa(atual: Etapa, destino: Etapa): boolean {
  return etapas.indexOf(destino) < etapas.indexOf(atual);
}

export function precisaPesar(destino: Etapa, pesoFinal: number | null, prontaEntrega = false): boolean {
  return pesoFinal === null && (destino === "pronta" || (destino === "entregue" && !prontaEntrega));
}

export function voltaParaAntesDaConferencia(destino: Etapa): boolean {
  return etapas.indexOf(destino) < etapas.indexOf("pronta");
}

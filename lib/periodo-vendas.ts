import type { Tela } from "./acesso";

const fuso = "America/Sao_Paulo";
const dataLocal = new Intl.DateTimeFormat("en-CA", {
  timeZone: fuso, year: "numeric", month: "2-digit", day: "2-digit",
});
const nomeMes = new Intl.DateTimeFormat("pt-BR", { timeZone: fuso, month: "long", year: "numeric" });

export type SecaoVendas = Extract<Tela, "vendas" | "historico">;

export function dataDaLoja(agora = new Date()): string {
  const partes = dataLocal.formatToParts(agora);
  const ano = partes.find(parte => parte.type === "year")!.value;
  const mes = partes.find(parte => parte.type === "month")!.value;
  const dia = partes.find(parte => parte.type === "day")!.value;
  return `${ano}-${mes}-${dia}`;
}

export function mesVigente(agora = new Date()) {
  const [ano, mes] = dataDaLoja(agora).split("-").map(Number);
  const inicio = `${String(ano).padStart(4, "0")}-${String(mes).padStart(2, "0")}-01`;
  const fim = new Date(Date.UTC(ano, mes, 1)).toISOString().slice(0, 10);
  return { inicio, fim, rotulo: nomeMes.format(agora) };
}

export function secaoDaVenda(dataVenda: string, periodo = mesVigente()): SecaoVendas {
  return dataVenda >= periodo.inicio && dataVenda < periodo.fim ? "vendas" : "historico";
}

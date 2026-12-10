import { z } from "zod";
import type { Tela } from "./acesso";

const fuso = "America/Sao_Paulo";
const dataLocal = new Intl.DateTimeFormat("en-CA", {
  timeZone: fuso, year: "numeric", month: "2-digit", day: "2-digit",
});
const nomeMes = new Intl.DateTimeFormat("pt-BR", { timeZone: fuso, month: "long", year: "numeric" });

export type SecaoVendas = Extract<Tela, "vendas" | "historico">;

// Os dois limites são inclusivos na consulta por data da venda.
export type IntervaloVendas = { inicio: string; fim: string };

export const periodosHistorico = {
  "outros-meses": "Outros meses",
  "este-mes": "Este mês",
  "mes-passado": "Mês passado",
  "30-dias": "Últimos 30 dias",
  "90-dias": "Últimos 90 dias",
  "todo-periodo": "Todo o período",
  personalizado: "Período personalizado",
} as const;

type PeriodoHistorico = keyof typeof periodosHistorico;
const periodoSchema = z.enum(Object.keys(periodosHistorico) as PeriodoHistorico[]);
const dataSchema = z.iso.date().refine(data => data >= "1000-01-01");

export type ParametrosListagem = Partial<Record<"q" | "pagina" | "periodo" | "inicio" | "fim", string | string[]>>;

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

function deslocarData(data: string, dias: number): string {
  const dia = new Date(data + "T00:00:00Z");
  dia.setUTCDate(dia.getUTCDate() + dias);
  return dia.toISOString().slice(0, 10);
}

export function limitesMesVigente(mes = mesVigente()): IntervaloVendas {
  return { inicio: mes.inicio, fim: deslocarData(mes.fim, -1) };
}

export function filtroHistorico(params: ParametrosListagem, agora = new Date()) {
  const periodo = periodoSchema.safeParse(params.periodo).data ?? "outros-meses";
  const query = { periodo, inicio: "", fim: "" };
  let intervalo: IntervaloVendas | undefined;
  let erro: string | undefined;

  switch (periodo) {
    case "este-mes":
      intervalo = limitesMesVigente(mesVigente(agora));
      break;
    case "mes-passado": {
      const fim = deslocarData(mesVigente(agora).inicio, -1);
      intervalo = { inicio: fim.slice(0, 7) + "-01", fim };
      break;
    }
    case "30-dias":
    case "90-dias": {
      const fim = dataDaLoja(agora);
      intervalo = { inicio: deslocarData(fim, periodo === "30-dias" ? -29 : -89), fim };
      break;
    }
    case "personalizado":
      query.inicio = dataSchema.safeParse(params.inicio).data ?? "";
      query.fim = dataSchema.safeParse(params.fim).data ?? "";
      if (!query.inicio || !query.fim) {
        erro = "Informe uma data inicial e uma data final válidas.";
      } else if (query.inicio > query.fim) {
        erro = "A data inicial deve ser anterior ou igual à data final.";
      } else {
        intervalo = { inicio: query.inicio, fim: query.fim };
      }
      break;
  }

  return { query, intervalo, erro };
}

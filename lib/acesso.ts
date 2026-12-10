export const telasOperacionais = {
  dashboard: { rotulo: "Painel", href: "/dashboard" },
  calculadora: { rotulo: "Calculadora", href: "/calculadora" },
  vendas: { rotulo: "Vendas do mês", href: "/vendas" },
  historico: { rotulo: "Histórico de vendas", href: "/vendas/historico" },
  producao: { rotulo: "Produção", href: "/producao" },
  lembretes: { rotulo: "Lembretes", href: "/lembretes" },
} as const;

export type Tela = keyof typeof telasOperacionais;

export const idsTelas = Object.keys(telasOperacionais) as Tela[];

export interface AcessoOperacional {
  telas: readonly Tela[];
}

export function interpretarTelas(valor: unknown): Tela[] {
  if (valor === null) return [...idsTelas];

  if (typeof valor === "string") {
    try {
      valor = JSON.parse(valor);
    } catch {
      return [];
    }
  }

  return Array.isArray(valor) ? idsTelas.filter(tela => valor.includes(tela)) : [];
}

export function temTela(user: AcessoOperacional, tela: Tela) {
  return user.telas.includes(tela);
}

export function rotaInicial(user: AcessoOperacional): string {
  const primeira = idsTelas.find(tela => temTela(user, tela));
  return primeira ? telasOperacionais[primeira].href : "/conta";
}

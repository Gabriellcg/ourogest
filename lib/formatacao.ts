const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function formatarReais(valor: number): string {
  return moeda.format(valor);
}

export function lerDecimal(valor: FormDataEntryValue | null): number {
  const texto = typeof valor === "string" ? valor.trim() : "";
  if (!/^(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(texto)) return NaN;
  return Number(texto.replace(",", "."));
}

export function formatarData(data: string): string {
  return data.slice(0, 10).split("-").reverse().join("/");
}

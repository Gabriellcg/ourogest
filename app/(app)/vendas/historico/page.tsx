import type { Metadata } from "next";
import { SalesList, type ParametrosVendas } from "@/components/sales-list";

export const metadata: Metadata = { title: "Histórico de vendas" };

export default function HistoricoPage({ searchParams }: { searchParams: ParametrosVendas }) {
  return <SalesList secao="historico" searchParams={searchParams} />;
}

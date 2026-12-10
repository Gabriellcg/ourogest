import type { Metadata } from "next";
import { SalesList, type ParametrosVendas } from "@/components/sales-list";

export const metadata: Metadata = { title: "Vendas do mês" };

export default function VendasPage({ searchParams }: { searchParams: ParametrosVendas }) {
  return <SalesList secao="vendas" searchParams={searchParams} />;
}

import type { Metadata } from "next";
import Link from "next/link";
import { SaleForm } from "@/components/sale-form";
import { requireTela } from "@/lib/auth";
import { listarProdutosParaVenda } from "@/lib/cadastros";
import { quilates, type Quilate } from "@/lib/calculo";
import { listarClientesDaLoja } from "@/lib/vendas";

export const metadata: Metadata = { title: "Nova venda" };

type Busca = Promise<{ quilate?: string | string[]; gramas?: string | string[]; valor?: string | string[] }>;

function decimalParam(valor: string | string[] | undefined, maximo: number) {
  if (typeof valor !== "string" || !/^\d+(\.\d{1,2})?$/.test(valor) || Number(valor) > maximo) return "";
  return valor.replace(".", ",");
}

export default async function NovaVendaPage({ searchParams }: { searchParams: Busca }) {
  const user = await requireTela("vendas");
  const [clientes, produtos, params] = await Promise.all([
    listarClientesDaLoja(user.loja_id), listarProdutosParaVenda(user.loja_id), searchParams,
  ]);
  const quilate = Number(params.quilate) as Quilate;

  return (
    <>
      <header className="workspace-heading">
        <Link className="text-link" href="/vendas">Voltar para vendas</Link>
        <h1>Nova venda</h1>
      </header>
      <SaleForm
        clientes={clientes}
        produtos={produtos}
        quilatePadrao={quilates.includes(quilate) ? quilate : 18}
        gramasPadrao={decimalParam(params.gramas, 999_999.99)}
        valorPadrao={decimalParam(params.valor, 9_999_999_999.99)}
      />
    </>
  );
}

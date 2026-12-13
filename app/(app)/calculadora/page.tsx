import type { Metadata } from "next";
import { CalculatorForm } from "@/components/calculator-form";
import { temTela } from "@/lib/acesso";
import { requireTela } from "@/lib/auth";
import { lerConfiguracoes } from "@/lib/configuracoes";

export const metadata: Metadata = { title: "Calculadora" };

export default async function CalculadoraPage() {
  const user = await requireTela("calculadora");
  const config = await lerConfiguracoes(user.loja_id);

  return (
    <>
      <header className="workspace-heading">
        <h1>Calculadora de peças</h1>
        <p>Estime o peso e o preço a partir das medidas da peça.</p>
      </header>
      <CalculatorForm cotacao={config.cotacao_ouro_24k} maoDeObraPadrao={config.mao_de_obra_padrao} podeVender={temTela(user, "vendas")} />
    </>
  );
}

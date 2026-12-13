import type { Metadata } from "next";
import Link from "next/link";
import { temTela } from "@/lib/acesso";
import { requireTela } from "@/lib/auth";
import { formatarReais } from "@/lib/formatacao";
import { lerIndicadores } from "@/lib/vendas";

export const metadata: Metadata = { title: "Minha joalheria" };

const dateFormat = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "long",
  timeZone: "America/Sao_Paulo",
});

export default async function DashboardPage() {
  const user = await requireTela("dashboard");
  const indicadores = await lerIndicadores(user.loja_id);

  return (
    <>
      <header className="workspace-heading heading-actions">
        <div className="workspace-heading">
          <h1>Minha joalheria</h1>
          <p>{indicadores.quantidade} {indicadores.quantidade === 1 ? "venda registrada" : "vendas registradas"}</p>
        </div>
        {temTela(user, "vendas") && <Link className="button" href="/vendas/nova">Nova venda</Link>}
      </header>

      <dl className="sale-metrics dashboard-metrics" aria-label="Totais de todas as vendas">
        <div className="card"><dt>Total vendido</dt><dd>{formatarReais(indicadores.vendido)}</dd></div>
        <div className="card"><dt>Recebido</dt><dd>{formatarReais(indicadores.recebido)}</dd></div>
        <div className="card"><dt>Em aberto</dt><dd>{formatarReais(indicadores.em_aberto)}</dd></div>
        <div className="card"><dt>Parcelas em atraso</dt><dd>{formatarReais(indicadores.atrasado)}</dd></div>
      </dl>

      <section className="card dashboard-card">
        <h2>Minha conta</h2>
        <dl className="account-details">
          <div>
            <dt>Conta</dt>
            <dd>{user.email}</dd>
          </div>
          <div>
            <dt>Assinatura</dt>
            <dd>{user.status_assinatura === "trial" ? "Teste grátis" : "Ativa"}</dd>
          </div>
          {user.status_assinatura === "trial" && user.trial_expira_em && (
            <div>
              <dt>Término do teste</dt>
              <dd>{dateFormat.format(new Date(user.trial_expira_em))}</dd>
            </div>
          )}
        </dl>
      </section>
    </>
  );
}

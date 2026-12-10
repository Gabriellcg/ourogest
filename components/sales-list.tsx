import Link from "next/link";
import { telasOperacionais } from "@/lib/acesso";
import { requireTela } from "@/lib/auth";
import { formatarData, formatarReais } from "@/lib/formatacao";
import { mesVigente, type SecaoVendas } from "@/lib/periodo-vendas";
import { etiquetasEtapa, etiquetasPagamento, idNumerico } from "@/lib/venda";
import { listarVendas, vendasPorPagina } from "@/lib/vendas";

export type ParametrosVendas = Promise<{ q?: string | string[]; pagina?: string | string[] }>;

export async function SalesList({ secao, searchParams }: { secao: SecaoVendas; searchParams: ParametrosVendas }) {
  const user = await requireTela(secao);
  const params = await searchParams;
  const busca = typeof params.q === "string" ? params.q.trim().slice(0, 150) : "";
  const numero = typeof params.pagina === "string" ? idNumerico(params.pagina) : null;
  const pagina = numero && numero <= Math.floor(Number.MAX_SAFE_INTEGER / vendasPorPagina) ? numero : 1;
  const periodo = mesVigente();
  const { vendas, temProxima } = await listarVendas(user.loja_id, busca, pagina, secao, periodo);
  const { href, rotulo } = telasOperacionais[secao];
  const paginaHref = (p: number) => ({ pathname: href, query: { ...(busca && { q: busca }), pagina: p } });

  return (
    <>
      <header className="workspace-heading heading-actions">
        <div className="workspace-heading">
          <h1>{rotulo}</h1>
          <p>{secao === "vendas" ? periodo.rotulo : "Vendas de outros meses"}</p>
        </div>
        {secao === "vendas" && <Link className="button" href="/vendas/nova">Nova venda</Link>}
      </header>
      <section className="card table-card" aria-label={rotulo}>
        <form className="tool-fields table-search" action={href}>
          <label>
            <span>Buscar por cliente ou peça</span>
            <input name="q" defaultValue={busca} maxLength={150} type="search" />
          </label>
          <button className="button button--secondary" type="submit">Buscar</button>
        </form>
        {vendas.length ? (
          <div className="table-scroll">
            <table className="sales-table">
              <thead><tr><th scope="col">Peça</th><th scope="col">Cliente</th><th scope="col">Data</th><th scope="col">Etapa</th><th scope="col">Pagamento</th><th scope="col">Total</th></tr></thead>
              <tbody>
                {vendas.map(venda => (
                  <tr key={venda.id}>
                    <th scope="row"><Link className="text-link" href={`/vendas/${venda.id}`}>{venda.descricao}</Link></th>
                    <td>{venda.cliente}</td>
                    <td className="table-date">{formatarData(venda.data_venda)}</td>
                    <td>{etiquetasEtapa[venda.etapa]}</td>
                    <td><span className={`payment-status payment-status--${venda.status_pagamento}`}>{etiquetasPagamento[venda.status_pagamento]}</span></td>
                    <td className="table-money">{formatarReais(venda.valor)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p>{busca ? "Nenhuma venda corresponde à busca." : "Nenhuma venda nesta página."}</p>}
        {(pagina > 1 || temProxima) && (
          <nav className="pagination" aria-label="Páginas de vendas">
            {pagina > 1 && <Link className="text-link" href={paginaHref(pagina - 1)}>Página anterior</Link>}
            <span>Página {pagina}</span>
            {temProxima && <Link className="text-link" href={paginaHref(pagina + 1)}>Próxima página</Link>}
          </nav>
        )}
      </section>
    </>
  );
}

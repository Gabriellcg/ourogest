import Link from "next/link";
import { telasOperacionais, temTela } from "@/lib/acesso";
import { requireTela } from "@/lib/auth";
import { formatarData, formatarReais } from "@/lib/formatacao";
import { filtroHistorico, limitesMesVigente, mesVigente, type ParametrosListagem, type SecaoVendas } from "@/lib/periodo-vendas";
import { etiquetasEtapa, etiquetasPagamento, idNumerico } from "@/lib/venda";
import { listarVendas, vendasPorPagina } from "@/lib/vendas";
import { HistoryPeriodFields } from "./history-period-fields";

export type ParametrosVendas = Promise<ParametrosListagem>;

export async function SalesList({ secao, searchParams }: { secao: SecaoVendas; searchParams: ParametrosVendas }) {
  const user = await requireTela(secao);
  const params = await searchParams;
  const busca = typeof params.q === "string" ? params.q.trim().slice(0, 150) : "";
  const numero = typeof params.pagina === "string" ? idNumerico(params.pagina) : null;
  const pagina = numero && numero <= Math.floor(Number.MAX_SAFE_INTEGER / vendasPorPagina) ? numero : 1;
  const agora = new Date();
  const mes = mesVigente(agora);
  const limitesMes = limitesMesVigente(mes);
  const historico = secao === "historico" ? filtroHistorico(params, agora) : null;
  const podeVerMesVigente = temTela(user, "vendas");
  const intervalo = historico ? historico.intervalo : limitesMes;
  const excluirMes = historico && (!podeVerMesVigente || historico.query.periodo === "outros-meses") ? limitesMes : undefined;
  const resultado = historico?.erro
    ? null
    : await listarVendas(user.loja_id, busca, pagina, { intervalo, excluirMes });
  const { href, rotulo } = telasOperacionais[secao];
  const query = {
    ...(busca && { q: busca }),
    ...(historico && { periodo: historico.query.periodo }),
    ...(historico?.query.periodo === "personalizado" && { inicio: historico.query.inicio, fim: historico.query.fim }),
  };
  const paginaHref = (p: number) => ({ pathname: href, query: { ...query, pagina: p } });

  return (
    <>
      <header className="workspace-heading heading-actions">
        <div className="workspace-heading">
          <h1>{rotulo}</h1>
          {!historico && <p>{mes.rotulo}</p>}
        </div>
        {secao === "vendas" && <Link className="button" href="/vendas/nova">Nova venda</Link>}
      </header>
      <section className="card table-card" aria-label={rotulo}>
        <form key={JSON.stringify(query)} className={historico ? "tool-fields history-filters" : "tool-fields table-search"}
          action={href} method="get">
          {historico && <HistoryPeriodFields query={historico.query} podeVerMesVigente={podeVerMesVigente} />}
          <label>
            <span>Buscar por cliente ou peça</span>
            <input name="q" defaultValue={busca} maxLength={150} type="search" />
          </label>
          <div className="history-filter-actions">
            <button className="button button--secondary" type="submit">{historico ? "Aplicar filtros" : "Buscar"}</button>
            {historico && <Link className="text-link" href={href}>Limpar filtros</Link>}
          </div>
        </form>
        {historico && intervalo && <p className="history-filter-note">{formatarData(intervalo.inicio)} a {formatarData(intervalo.fim)}</p>}
        {historico && !podeVerMesVigente && <p className="history-filter-note">As vendas do mês vigente exigem acesso à tela Vendas do mês.</p>}
        {historico?.erro && <p className="history-filter-note" role="alert">{historico.erro}</p>}
        {resultado && (resultado.vendas.length ? (
          <div className="table-scroll">
            <table className="sales-table">
              <thead><tr><th scope="col">Peça</th><th scope="col">Cliente</th><th scope="col">Data</th><th scope="col">Etapa</th><th scope="col">Pagamento</th><th scope="col">Total</th></tr></thead>
              <tbody>
                {resultado.vendas.map(venda => (
                  <tr key={venda.id}>
                    <th scope="row"><Link className="text-link" href={{
                      pathname: `/vendas/${venda.id}`,
                      query: historico ? { ...query, pagina, origem: "historico" } : undefined,
                    }}>{venda.descricao}</Link></th>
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
        ) : <p>{busca ? "Nenhuma venda corresponde à busca neste período." : "Nenhuma venda encontrada neste período."}</p>)}
        {resultado && (pagina > 1 || resultado.temProxima) && (
          <nav className="pagination" aria-label="Páginas de vendas">
            {pagina > 1 && <Link className="text-link" href={paginaHref(pagina - 1)}>Página anterior</Link>}
            <span>Página {pagina}</span>
            {resultado.temProxima && <Link className="text-link" href={paginaHref(pagina + 1)}>Próxima página</Link>}
          </nav>
        )}
      </section>
    </>
  );
}

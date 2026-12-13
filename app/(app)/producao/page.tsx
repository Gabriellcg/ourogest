import type { Metadata } from "next";
import Link from "next/link";
import { ProductionForm } from "@/components/production-form";
import { temTela } from "@/lib/acesso";
import { mesVigente, secaoDaVenda } from "@/lib/periodo-vendas";
import { requireTela } from "@/lib/auth";
import { listarQuadro, pecasPorColuna } from "@/lib/ordens-producao";
import { etapas } from "@/lib/producao";
import { etiquetasEtapa, idNumerico } from "@/lib/venda";

export const metadata: Metadata = { title: "Produção" };

type Busca = Promise<{ q?: string | string[]; pagina?: string | string[] }>;

export default async function ProducaoPage({ searchParams }: { searchParams: Busca }) {
  const user = await requireTela("producao");
  const params = await searchParams;
  const busca = typeof params.q === "string" ? params.q.trim().slice(0, 150) : "";
  const numero = typeof params.pagina === "string" ? idNumerico(params.pagina) : null;
  const pagina = numero && numero <= Math.floor(Number.MAX_SAFE_INTEGER / pecasPorColuna) ? numero : 1;
  const periodo = mesVigente();
  const { pecas, temProxima } = await listarQuadro(user.loja_id, busca, pagina);
  const paginaHref = (p: number) => ({ pathname: "/producao", query: { ...(busca && { q: busca }), pagina: p } });

  return (
    <>
      <header className="workspace-heading heading-actions">
        <h1>Produção</h1>
        {temTela(user, "vendas") && <Link className="button" href="/vendas/nova">Nova venda</Link>}
      </header>
      <form className="tool-fields table-search" action="/producao">
        <label>
          <span>Buscar por cliente ou peça</span>
          <input name="q" defaultValue={busca} maxLength={150} type="search" />
        </label>
        <button className="button button--secondary" type="submit">Buscar</button>
      </form>
      <div className="production-board" role="region" aria-label="Quadro de produção" tabIndex={0}>
        {etapas.map(etapa => {
          const cartoes = pecas.filter(peca => peca.etapa === etapa);
          return (
            <section className="production-column" key={etapa} aria-labelledby={`etapa-${etapa}`}>
              <header>
                <h2 id={`etapa-${etapa}`}>{etiquetasEtapa[etapa]}</h2>
                {cartoes.length > 0 && <span aria-label={`${cartoes[0].total} peças`}>{cartoes[0].total}</span>}
              </header>
              {cartoes.length ? (
                <ul>
                  {cartoes.map(peca => (
                    <li key={peca.id} className="production-card">
                      {temTela(user, secaoDaVenda(peca.data_venda, periodo)) ? <Link className="text-link" href={`/vendas/${peca.id}`}>{peca.descricao}</Link> : <strong>{peca.descricao}</strong>}
                      <p>{peca.cliente} · #{peca.id}</p>
                      <ProductionForm vendaId={peca.id} atual={peca.etapa} pesoFinal={peca.gramas_final}
                        prontaEntrega={peca.origem_produto === "pronta_entrega"}
                        key={`${peca.id}-${peca.etapa}-${peca.gramas_final}`} />
                    </li>
                  ))}
                </ul>
              ) : <p className="empty-column">Nenhuma peça nesta etapa.</p>}
            </section>
          );
        })}
      </div>
      {(pagina > 1 || temProxima) && (
        <nav className="pagination" aria-label="Páginas do quadro">
          {pagina > 1 && <Link className="text-link" href={paginaHref(pagina - 1)}>Página anterior</Link>}
          <span>Página {pagina}</span>
          {temProxima && <Link className="text-link" href={paginaHref(pagina + 1)}>Próxima página</Link>}
        </nav>
      )}
    </>
  );
}

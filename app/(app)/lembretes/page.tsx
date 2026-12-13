import type { Metadata } from "next";
import Link from "next/link";
import { ReminderContact } from "@/components/reminder-contact";
import { temTela } from "@/lib/acesso";
import { mesVigente, secaoDaVenda } from "@/lib/periodo-vendas";
import { requireTela } from "@/lib/auth";
import { formatarData, formatarReais } from "@/lib/formatacao";
import { lembretesPorPagina, listarCobrancas, listarRecompras } from "@/lib/lembretes";
import { idNumerico } from "@/lib/venda";
import { linkWhatsApp } from "@/lib/whatsapp";

export const metadata: Metadata = { title: "Lembretes" };

type Parametros = Promise<{ tipo?: string | string[]; pagina?: string | string[] }>;

export default async function LembretesPage({ searchParams }: { searchParams: Parametros }) {
  const user = await requireTela("lembretes");
  const params = await searchParams;
  const periodo = mesVigente();
  const tipo = params.tipo === "recompra" ? "recompra" : "cobranca";
  const numero = typeof params.pagina === "string" ? idNumerico(params.pagina) : null;
  const pagina = numero && numero <= Math.floor(Number.MAX_SAFE_INTEGER / lembretesPorPagina) ? numero : 1;
  const registros = tipo === "cobranca"
    ? await listarCobrancas(user.loja_id, pagina)
    : await listarRecompras(user.loja_id, pagina);
  const href = (p: number) => ({ pathname: "/lembretes", query: { tipo, pagina: p } });

  return (
    <>
      <header className="workspace-heading"><h1>Lembretes</h1></header>
      <nav className="reminder-tabs" aria-label="Tipo de lembrete">
        <Link href="/lembretes" className="button button--secondary" aria-current={tipo === "cobranca" ? "page" : undefined}>Cobranças</Link>
        <Link href="/lembretes?tipo=recompra" className="button button--secondary" aria-current={tipo === "recompra" ? "page" : undefined}>Recompras</Link>
      </nav>
      <section className="card sale-card" aria-labelledby="lembretes-title">
        <h2 id="lembretes-title">{tipo === "cobranca" ? "Parcelas em atraso" : "Clientes para recompra"}</h2>
        <p>{tipo === "cobranca" ? "A parcela sai da lista quando o pagamento é registrado." : "Depois de falar com o cliente, registre o contato para retirar o lembrete da lista."}</p>
        {registros.length ? (
          <ul className="reminder-list">
            {registros.slice(0, lembretesPorPagina).map(item => {
              const cobranca = "parcela_id" in item;
              const mensagem = cobranca
                ? `Olá, ${item.nome}! Aqui é da ${user.loja_nome}. A parcela de ${formatarReais(item.valor)} referente a ${item.descricao} venceu em ${formatarData(item.vencimento)}. Posso ajudar com o pagamento?`
                : `Olá, ${item.nome}! Aqui é da ${user.loja_nome}. Como está a sua peça ${item.ultima_peca}? Se quiser conversar sobre uma próxima peça, estou à disposição.`;

              return (
                <li key={cobranca ? item.parcela_id : item.cliente_id}>
                  <div className="reminder-row-heading">
                    <div>
                      <h3>{item.nome}</h3>
                      <p>{cobranca ? item.descricao : item.ultima_peca}{item.telefone ? ` · ${item.telefone}` : ""}</p>
                    </div>
                    {cobranca ? <strong>{formatarReais(item.valor)}</strong> : null}
                  </div>
                  {cobranca ? (
                    <p>Vencimento em {formatarData(item.vencimento)} · {item.dias_atraso} {item.dias_atraso === 1 ? "dia" : "dias"} em atraso{temTela(user, secaoDaVenda(item.data_venda, periodo)) && <> · <Link className="text-link" href={`/vendas/${item.venda_id}`}>Ver venda</Link></>}</p>
                  ) : (
                    <p>Entregue em {formatarData(item.data_entrega)} · {item.dias_desde_entrega} {item.dias_desde_entrega === 1 ? "dia" : "dias"} desde a entrega</p>
                  )}
                  <ReminderContact clienteId={item.cliente_id} telefone={item.telefone}
                    url={linkWhatsApp(item.telefone, mensagem)} recompra={!cobranca} />
                </li>
              );
            })}
          </ul>
        ) : <p>{tipo === "cobranca" ? "Nenhuma parcela em atraso nesta página." : "Nenhum cliente para recompra nesta página."}</p>}
      </section>
      {(pagina > 1 || registros.length > lembretesPorPagina) && (
        <nav className="pagination" aria-label="Páginas de lembretes">
          {pagina > 1 && <Link className="text-link" href={href(pagina - 1)}>Página anterior</Link>}
          <span>Página {pagina}</span>
          {registros.length > lembretesPorPagina && <Link className="text-link" href={href(pagina + 1)}>Próxima página</Link>}
        </nav>
      )}
    </>
  );
}

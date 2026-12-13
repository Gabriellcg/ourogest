import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PaymentForm } from "@/components/payment-form";
import { ProductionForm } from "@/components/production-form";
import { telasOperacionais, temTela } from "@/lib/acesso";
import { secaoDaVenda, type ParametrosListagem } from "@/lib/periodo-vendas";
import { requireOperationalUser } from "@/lib/auth";
import { formatarData, formatarReais } from "@/lib/formatacao";
import { etiquetasEtapa, etiquetasPagamento, formasPagamento, idNumerico, modalidades, origensProduto } from "@/lib/venda";
import { lerHistoricoProducao, lerVenda } from "@/lib/vendas";

export const metadata: Metadata = { title: "Detalhe da venda" };

const decimal = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });

const dataHistorico = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo",
});

const tipos = { avista: "À vista", entrada: "Entrada", parcela: "Parcela", restante: "Restante na entrega" };

export default async function VendaPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<ParametrosListagem & { origem?: string | string[] }>;
}) {
  const user = await requireOperationalUser();
  const id = idNumerico((await params).id);
  if (!id) notFound();
  const dados = await lerVenda(user.loja_id, id, user);
  if (!dados) notFound();

  const { venda, parcelas } = dados;
  const prontaEntrega = venda.origem_produto === "pronta_entrega";
  const { origem, periodo, inicio, fim, q, pagina } = await searchParams;
  const veioDoHistorico = origem === "historico" && temTela(user, "historico");
  const retorno = telasOperacionais[veioDoHistorico ? "historico" : secaoDaVenda(venda.data_venda)];
  const retornoHref = { pathname: retorno.href, query: veioDoHistorico ? { periodo, inicio, fim, q, pagina } : undefined };
  const podeProducao = temTela(user, "producao");
  const historico = podeProducao ? await lerHistoricoProducao(user.loja_id, id) : [];
  return (
    <>
      <header className="workspace-heading">
        <Link className="text-link" href={retornoHref}>Voltar para {retorno.rotulo.toLowerCase()}</Link>
        <h1>{venda.descricao}</h1>
        <p>{venda.cliente} · Venda #{venda.id} · {formatarData(venda.data_venda)}</p>
      </header>

      <section className="card sale-card" aria-label="Resumo da venda">
        <dl className="sale-metrics">
          <div><dt>Valor da venda</dt><dd>{formatarReais(venda.valor)}</dd></div>
          <div><dt>Recebido</dt><dd>{formatarReais(venda.total_pago)}</dd></div>
          <div><dt>Saldo</dt><dd>{formatarReais(venda.saldo)}</dd></div>
        </dl>
        <p>{modalidades[venda.modalidade]} · {etiquetasEtapa[venda.etapa]} · <span className={`payment-status payment-status--${venda.status_pagamento}`}>{etiquetasPagamento[venda.status_pagamento]}</span></p>
        <p>
          {venda.origem_produto && origensProduto[venda.origem_produto] + " · "}
          {venda.quilate}k
          {venda.gramas > 0 && " · " + decimal.format(venda.gramas) + (prontaEntrega ? " g cadastrados" : " g estimados")}
          {venda.preco_grama !== null && " · " + formatarReais(venda.preco_grama) + " por grama na venda"}
        </p>
      </section>

      {podeProducao && <section className="card sale-card" aria-labelledby="producao-title">
        <header className="heading-actions">
          <h2 id="producao-title">Produção</h2>
          <Link className="text-link" href="/producao">Ver quadro</Link>
        </header>
        <p>Etapa atual · {etiquetasEtapa[venda.etapa]}</p>
        {venda.gramas_final !== null && (
          <dl className="production-weight">
            <div><dt>Peso final</dt><dd>{decimal.format(venda.gramas_final)} g</dd></div>
            <div><dt>Ajuste de peso</dt><dd>{venda.ajuste_peso === 0 ? "Valor mantido" : formatarReais(venda.ajuste_peso)}</dd></div>
            {venda.ajuste_motivo && <div><dt>Nota da conferência</dt><dd>{venda.ajuste_motivo}</dd></div>}
          </dl>
        )}
        <ProductionForm vendaId={venda.id} atual={venda.etapa} pesoFinal={venda.gramas_final}
          prontaEntrega={prontaEntrega}
          key={`${venda.id}-${venda.etapa}-${venda.gramas_final}`} />
        {historico.length > 0 && (
          <div>
            <h3>Histórico de etapas</h3>
            <ol className="production-history">
              {historico.map(registro => (
                <li key={registro.id}>
                  <strong>{etiquetasEtapa[registro.etapa]}</strong>
                  <p><time dateTime={registro.em.toISOString()}>{dataHistorico.format(registro.em)}</time>{registro.autor ? ` · ${registro.autor}` : ""}</p>
                  {registro.motivo && <p>{registro.motivo}</p>}
                </li>
              ))}
            </ol>
          </div>
        )}
      </section>}

      <section className="card sale-card" aria-labelledby="parcelas-title">
        <h2 id="parcelas-title">Parcelas</h2>
        {parcelas.length ? (
          <ol className="installment-list">
            {parcelas.map(parcela => (
              <li key={parcela.id}>
                <div className="installment-summary">
                  <div>
                    <h3>{parcela.tipo === "parcela" ? `Parcela ${parcela.numero}` : tipos[parcela.tipo]}</h3>
                    <p>{parcela.vencimento ? `Vence em ${formatarData(parcela.vencimento)}` : "Vence na entrega"}</p>
                  </div>
                  <div className="installment-state">
                    <strong>{formatarReais(parcela.valor)}</strong>
                    <span className={`payment-status payment-status--${parcela.pago_em ? "pago" : parcela.atrasada ? "atrasado" : "em_aberto"}`}>
                      {parcela.pago_em ? "Pago" : parcela.atrasada ? "Atrasado" : "Em aberto"}
                    </span>
                  </div>
                </div>
                {parcela.pago_em ? (
                  <p>Recebido em {formatarData(parcela.pago_em)} · {formatarReais(parcela.valor_pago ?? parcela.valor)}{parcela.forma ? ` · ${formasPagamento[parcela.forma]}` : ""}</p>
                ) : (
                  <PaymentForm vendaId={venda.id} parcelaId={parcela.id} numero={parcela.numero} />
                )}
              </li>
            ))}
          </ol>
        ) : <p>Esta venda não tem parcelas registradas.</p>}
      </section>
    </>
  );
}

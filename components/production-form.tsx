"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import {
  etapasDisponiveis, precisaPesar, producaoSchema, voltaEtapa, voltaParaAntesDaConferencia,
  type PreviaPeso,
} from "@/lib/producao";
import { formatarReais, lerDecimal } from "@/lib/formatacao";
import { etiquetasEtapa, type Etapa } from "@/lib/venda";

const decimal = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });

export function ProductionForm({ vendaId, atual, pesoFinal, prontaEntrega = false }: {
  vendaId: number;
  atual: Etapa;
  pesoFinal: number | null;
  prontaEntrega?: boolean;
}) {
  const router = useRouter();
  const destinos = etapasDisponiveis(atual);
  const [destino, setDestino] = useState<Etapa | "">(() => atual === "entregue" ? "" : destinos[0]);
  const [gramas, setGramas] = useState("");
  const [previa, setPrevia] = useState<PreviaPeso | null>(null);
  const [ajuste, setAjuste] = useState("manter");
  const [pendente, setPendente] = useState<"simular" | "mover" | null>(null);
  const [erro, setErro] = useState("");
  const voltando = destino !== "" && voltaEtapa(atual, destino);
  const pesar = destino !== "" && !voltando && precisaPesar(destino, pesoFinal, prontaEntrega);

  async function enviar(dados: unknown) {
    const validado = producaoSchema.safeParse(dados);
    if (!validado.success) {
      setErro(validado.error.issues[0]?.message ?? "Confira os dados da produção.");
      return null;
    }

    setPendente(validado.data.acao);
    setErro("");
    try {
      const resposta = await fetch(`/api/vendas/${vendaId}/producao`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validado.data),
      });
      const corpo = await resposta.json().catch(() => null);
      if (!resposta.ok) {
        setErro(corpo?.error ?? "Não foi possível atualizar. Tente novamente.");
        return null;
      }
      return corpo as { previa?: PreviaPeso } | null;
    } catch {
      setErro("A conexão caiu. Confira a etapa da peça antes de tentar novamente.");
      return null;
    } finally {
      setPendente(null);
    }
  }

  async function simular() {
    setPrevia(null);
    setAjuste("manter");
    const resposta = await enviar({ acao: "simular", atual, gramas: lerDecimal(gramas) });
    if (resposta?.previa) setPrevia(resposta.previa);
  }

  async function mover(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const dados = new FormData(event.currentTarget);
    const resposta = await enviar({
      acao: "mover",
      atual,
      destino,
      motivo: String(dados.get("motivo") ?? ""),
      peso: pesar ? {
        gramas: lerDecimal(gramas),
        ajuste: ajuste === "aplicar" ? previa?.sugestao ?? 0 : 0,
        motivo: String(dados.get("motivoPeso") ?? ""),
      } : undefined,
    });
    if (resposta) router.refresh();
  }

  return (
    <details className="production-control">
      <summary>Alterar etapa</summary>
      <form className="tool-fields production-form" method="post" onSubmit={mover}>
        <label className="field-wide">
          <span>Etapa de destino</span>
          <select value={destino} required disabled={pendente !== null} onChange={event => {
            setDestino(event.target.value as Etapa | "");
            setPrevia(null);
            setAjuste("manter");
            setErro("");
          }}>
            <option value="" disabled>Selecione uma etapa</option>
            {destinos.map(etapa => (
              <option key={etapa} value={etapa}>
                {voltaEtapa(atual, etapa) ? "Voltar para" : "Avançar para"} {etiquetasEtapa[etapa].toLowerCase()}
              </option>
            ))}
          </select>
        </label>
        {voltando && (
          <label className="field-wide">
            <span>Motivo da devolução</span>
            <textarea name="motivo" rows={2} maxLength={500} required disabled={pendente !== null} />
            {pesoFinal !== null && destino && voltaParaAntesDaConferencia(destino) && (
              <small>A peça voltará para uma nova conferência de peso. Os ajustes nas parcelas em aberto serão desfeitos.</small>
            )}
          </label>
        )}
        {pesar && (
          <>
            <label className="field-wide">
              <span>Peso final (g)</span>
              <input inputMode="decimal" value={gramas} required maxLength={18} disabled={pendente !== null}
                onChange={event => { setGramas(event.target.value); setPrevia(null); setAjuste("manter"); setErro(""); }} />
            </label>
            <button className="button button--secondary tool-submit field-wide" type="button" onClick={simular} disabled={pendente !== null}>
              {pendente === "simular" ? "Calculando…" : "Conferir peso"}
            </button>
            {previa && (
              <div className="weight-preview field-wide" aria-live="polite">
                {previa.diferenca !== null && <p>Diferença de {decimal.format(Math.abs(previa.diferenca))} g{previa.diferenca > 0 ? " a mais" : previa.diferenca < 0 ? " a menos" : ""}.</p>}
                {previa.dentroDaTolerancia && <p>Peso dentro da tolerância da loja.</p>}
                {previa.restricao && <p>{previa.restricao}</p>}
                {previa.sugestao !== 0 && !previa.restricao && (
                  <label>
                    <span>Ajuste na venda</span>
                    <select value={ajuste} disabled={pendente !== null} onChange={event => setAjuste(event.target.value)}>
                      <option value="manter">Manter o valor da venda</option>
                      <option value="aplicar">{previa.sugestao > 0 ? "Cobrar" : "Descontar"} {formatarReais(Math.abs(previa.sugestao))}</option>
                    </select>
                  </label>
                )}
                <label>
                  <span>Nota da conferência (opcional)</span>
                  <textarea name="motivoPeso" rows={2} maxLength={500} disabled={pendente !== null} />
                </label>
              </div>
            )}
          </>
        )}
        {erro && <p className="form-error field-wide" role="alert">{erro}</p>}
        <button className="button tool-submit field-wide" type="submit"
          disabled={pendente !== null || !destino || (pesar && !previa)}>
          {pendente === "mover" ? "Atualizando…" : "Confirmar etapa"}
        </button>
      </form>
    </details>
  );
}

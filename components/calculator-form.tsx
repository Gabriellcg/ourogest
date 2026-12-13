"use client";

import Link from "next/link";
import { type FormEvent, useState } from "react";
import {
  calcularEstimativa, densidadeReferencia, quilates,
  type Estimativa, type Formato, type Quilate,
} from "@/lib/calculo";
import { formatarReais, lerDecimal } from "@/lib/formatacao";

const formatos = {
  alianca: {
    rotulo: "Aliança reta",
    medidas: [
      { id: "diametroInterno", rotulo: "Diâmetro interno (mm)", exemplo: "18" },
      { id: "largura", rotulo: "Largura (mm)", exemplo: "5" },
      { id: "espessura", rotulo: "Espessura da parede (mm)", exemplo: "1,5" },
    ],
  },
  chapa: {
    rotulo: "Chapa retangular",
    medidas: [
      { id: "comprimento", rotulo: "Comprimento (mm)", exemplo: "20" },
      { id: "largura", rotulo: "Largura (mm)", exemplo: "10" },
      { id: "espessura", rotulo: "Espessura (mm)", exemplo: "0,8" },
    ],
  },
  fio: {
    rotulo: "Fio redondo",
    medidas: [
      { id: "comprimento", rotulo: "Comprimento (mm)", exemplo: "50" },
      { id: "diametro", rotulo: "Diâmetro (mm)", exemplo: "1" },
    ],
  },
} satisfies Record<Formato, {
  rotulo: string;
  medidas: { id: string; rotulo: string; exemplo: string }[];
}>;

const numero = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 3 });

export function CalculatorForm({ cotacao, maoDeObraPadrao, podeVender }: { cotacao: number; maoDeObraPadrao: number; podeVender: boolean }) {
  const [formato, setFormato] = useState<Formato>("alianca");
  const [quilate, setQuilate] = useState<Quilate>(18);
  const [densidade, setDensidade] = useState<string | null>(null);
  const [estimativa, setEstimativa] = useState<Estimativa | null>(null);
  const [erro, setErro] = useState("");

  function calcular(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const medidas = Object.fromEntries(
      formatos[formato].medidas.map(({ id }) => [id, lerDecimal(form.get(id))]),
    );

    const resultado = calcularEstimativa({
      ...medidas,
      formato,
      quilate,
      densidade: lerDecimal(form.get("densidade")),
      maoDeObra: lerDecimal(form.get("maoDeObra")),
      cotacao,
    });

    if ("erro" in resultado) {
      setEstimativa(null);
      setErro(resultado.erro);
      return;
    }

    setErro("");
    setEstimativa(resultado.estimativa);
  }

  return (
    <div className="calculator-grid">
      <form className="card tool-form" method="post" onSubmit={calcular} onChange={() => { setEstimativa(null); setErro(""); }}>
        <div className="tool-fields">
          <label>
            <span>Formato da peça</span>
            <select value={formato} onChange={event => setFormato(event.target.value as Formato)}>
              {Object.entries(formatos).map(([id, { rotulo }]) => <option key={id} value={id}>{rotulo}</option>)}
            </select>
          </label>
          <label>
            <span>Quilate</span>
            <select value={quilate} onChange={event => {
              setQuilate(Number(event.target.value) as Quilate);
              setDensidade(null);
            }}>
              {quilates.map(valor => <option key={valor} value={valor}>{valor}k</option>)}
            </select>
          </label>
        </div>
        <fieldset key={formato} className="tool-fields">
          <legend>Medidas da peça</legend>
          {formatos[formato].medidas.map(({ id, rotulo, exemplo }) => (
            <label key={id}>
              <span>{rotulo}</span>
              <input name={id} inputMode="decimal" maxLength={18} placeholder={exemplo} required />
            </label>
          ))}
        </fieldset>
        <div className="tool-fields">
          <label>
            <span>Densidade da liga (g/cm³)</span>
            <input name="densidade" inputMode="decimal" maxLength={18}
              value={densidade ?? numero.format(densidadeReferencia(quilate))}
              onChange={event => setDensidade(event.target.value)} required />
            <small>Referência para uma liga com prata e cobre. Ajuste conforme a sua liga.</small>
          </label>
          <label>
            <span>Mão de obra (R$)</span>
            <input name="maoDeObra" inputMode="decimal" maxLength={18}
              defaultValue={maoDeObraPadrao.toFixed(2).replace(".", ",")} required />
          </label>
        </div>
        {erro && <p className="form-error" role="alert">{erro}</p>}
        <button className="button tool-submit" type="submit">Calcular estimativa</button>
      </form>

      <section className="card estimate-card" aria-labelledby="estimate-title">
        <h2 id="estimate-title">Estimativa da peça</h2>
        <p className="estimate-rate">Cotação 24k da loja: {formatarReais(cotacao)} por grama</p>
        <div aria-live="polite">
          {estimativa ? (
            <>
              <p className="estimate-weight">
                {estimativa.gramas < 0.001 ? "< 0,001" : numero.format(estimativa.gramas)} g
              </p>
              <dl className="estimate-details">
                <div><dt>Preço do grama ({quilate}k)</dt><dd>{formatarReais(estimativa.precoPorGrama)}</dd></div>
                <div><dt>Valor do ouro</dt><dd>{formatarReais(estimativa.metal)}</dd></div>
                <div><dt>Mão de obra</dt><dd>{formatarReais(estimativa.maoDeObra)}</dd></div>
                <div className="estimate-total"><dt>Preço estimado</dt><dd>{formatarReais(estimativa.total)}</dd></div>
              </dl>
              {podeVender && <Link className="button button--secondary" href={{
                pathname: "/vendas/nova",
                query: { quilate, gramas: estimativa.gramas.toFixed(2), valor: estimativa.total.toFixed(2) },
              }}>Usar na nova venda</Link>}
            </>
          ) : <p className="estimate-empty">Preencha as medidas para ver o peso e o preço estimados.</p>}
        </div>
      </section>
    </div>
  );
}

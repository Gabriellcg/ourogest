"use client";

import { useState } from "react";
import { periodosHistorico, type filtroHistorico } from "@/lib/periodo-vendas";

export function HistoryPeriodFields({
  query, podeVerMesVigente,
}: {
  query: ReturnType<typeof filtroHistorico>["query"];
  podeVerMesVigente: boolean;
}) {
  const [periodo, definirPeriodo] = useState<string>(query.periodo);

  return (
    <>
      <label>
        <span>Período</span>
        <select name="periodo" value={periodo} onChange={evento => definirPeriodo(evento.target.value)}>
          {Object.entries(periodosHistorico).map(([id, rotulo]) => (
            <option key={id} value={id} disabled={id === "este-mes" && !podeVerMesVigente}>{rotulo}</option>
          ))}
        </select>
      </label>
      {periodo === "personalizado" && (
        <>
          <label>
            <span>Data inicial</span>
            <input type="date" name="inicio" min="1000-01-01" max="9999-12-31" defaultValue={query.inicio} required />
          </label>
          <label>
            <span>Data final</span>
            <input type="date" name="fim" min="1000-01-01" max="9999-12-31" defaultValue={query.fim} required />
          </label>
        </>
      )}
    </>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { idsTelas, telasOperacionais, type Tela } from "@/lib/acesso";

export function TeamScreens({ telas, disabled }: { telas: readonly Tela[]; disabled: boolean }) {
  return (
    <fieldset className="tool-fields team-screens" disabled={disabled}>
      <legend>Telas liberadas</legend>
      {idsTelas.map(tela => (
        <label key={tela}>
          <input type="checkbox" name="telas" value={tela} defaultChecked={telas.includes(tela)} />
          <span>{telasOperacionais[tela].rotulo}</span>
        </label>
      ))}
    </fieldset>
  );
}

export function EditTeamScreens({ id, telas }: { id: number; telas: Tela[] }) {
  const router = useRouter();
  const [pendente, setPendente] = useState(false);
  const [aviso, setAviso] = useState<{ texto: string; erro: boolean } | null>(null);

  async function salvar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const definidas = new FormData(event.currentTarget).getAll("telas");
    setPendente(true);
    setAviso(null);
    try {
      const resposta = await fetch(`/api/equipe/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ telas: definidas }),
      });
      const corpo = await resposta.json().catch(() => null);
      if (!resposta.ok) {
        setAviso({ texto: corpo?.error ?? "Não foi possível salvar as telas.", erro: true });
        return;
      }
      setAviso({ texto: "Telas atualizadas.", erro: false });
      router.refresh();
    } catch {
      setAviso({ texto: "A conexão caiu. Tente novamente.", erro: true });
    } finally {
      setPendente(false);
    }
  }

  return (
    <details className="production-control field-wide">
      <summary>Editar telas</summary>
      <form className="team-screens-form" method="post" onSubmit={salvar}>
        <TeamScreens key={telas.join(",")} telas={telas} disabled={pendente} />
        {aviso && <p className={aviso.erro ? "form-error" : "form-success"} role={aviso.erro ? "alert" : "status"}>{aviso.texto}</p>}
        <button className="button button--secondary tool-submit" type="submit" disabled={pendente}>
          {pendente ? "Salvando…" : "Salvar telas"}
        </button>
      </form>
    </details>
  );
}

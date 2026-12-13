"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { telasPadrao } from "@/lib/acesso";
import { TeamScreens } from "./team-screens";

export function TeamForm() {
  const router = useRouter();
  const [pendente, setPendente] = useState(false);
  const [aviso, setAviso] = useState<{ texto: string; erro: boolean } | null>(null);

  async function cadastrar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const campos = new FormData(form);
    const dados = { ...Object.fromEntries(campos), telas: campos.getAll("telas") };
    setPendente(true);
    setAviso(null);
    try {
      const resposta = await fetch("/api/equipe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(dados),
      });
      if (!resposta.ok) {
        const corpo = await resposta.json().catch(() => null);
        setAviso({ texto: corpo?.error ?? "Não foi possível cadastrar.", erro: true });
        return;
      }
      form.reset();
      setAviso({ texto: "Conta de funcionário criada.", erro: false });
      router.refresh();
    } catch {
      setAviso({ texto: "A conexão caiu. Confira a equipe antes de tentar novamente.", erro: true });
    } finally {
      setPendente(false);
    }
  }

  return (
    <form className="card tool-form settings-card dashboard-card" method="post" onSubmit={cadastrar}>
      <h2>Cadastrar funcionário</h2>
      <fieldset className="tool-fields" disabled={pendente}>
        <label>
          <span>Nome</span>
          <input name="nome" autoComplete="off" minLength={4} maxLength={150} required />
        </label>
        <label>
          <span>E-mail</span>
          <input name="email" type="email" autoComplete="off" maxLength={190} required />
        </label>
        <label>
          <span>Senha inicial</span>
          <input name="senha" type="password" autoComplete="new-password" minLength={8} maxLength={72} required />
        </label>
      </fieldset>
      <TeamScreens telas={telasPadrao} disabled={pendente} />
      {aviso && <p className={aviso.erro ? "form-error" : "form-success"} role={aviso.erro ? "alert" : "status"}>{aviso.texto}</p>}
      <button className="button tool-submit" disabled={pendente} type="submit">
        {pendente ? "Cadastrando…" : "Cadastrar funcionário"}
      </button>
    </form>
  );
}

export function TeamAccess({ id, nome, ativo }: { id: number; nome: string; ativo: boolean }) {
  const router = useRouter();
  const [pendente, setPendente] = useState(false);
  const [erro, setErro] = useState("");

  async function alterar() {
    setPendente(true);
    setErro("");
    try {
      const resposta = await fetch(`/api/equipe/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ativo: !ativo }),
      });
      if (resposta.ok) {
        router.refresh();
        return;
      }
      const corpo = await resposta.json().catch(() => null);
      setErro(corpo?.error ?? "Não foi possível atualizar o acesso.");
    } catch {
      setErro("A conexão caiu. Tente novamente.");
    } finally {
      setPendente(false);
    }
  }

  return (
    <div className="team-access">
      <button className="button button--secondary" type="button" onClick={alterar} disabled={pendente}
        aria-label={`${ativo ? "Desativar" : "Ativar"} acesso de ${nome}`}>
        {pendente ? "Atualizando…" : ativo ? "Desativar acesso" : "Ativar acesso"}
      </button>
      {erro && <p className="form-error" role="alert">{erro}</p>}
    </div>
  );
}

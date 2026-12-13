"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function ControleAcesso({ sessao, nome }: { sessao?: number; nome?: string }) {
  const router = useRouter();
  const [pendente, setPendente] = useState(false);
  const [erro, setErro] = useState("");

  async function executar() {
    setPendente(true);
    setErro("");
    try {
      const resposta = await fetch("/api/acessos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sessao === undefined ? { acao: "ocupar" } : { acao: "encerrar", id: sessao }),
      });
      if (resposta.status === 401) {
        router.replace("/login?motivo=sessao");
        return;
      }
      if (!resposta.ok) {
        const dados = await resposta.json();
        setErro(dados.error || "Não foi possível atualizar os acessos.");
        return;
      }
      if (sessao === undefined) router.replace("/dashboard");
      router.refresh();
    } catch {
      setErro("Não foi possível conectar ao OuroGest. Tente novamente.");
    } finally {
      setPendente(false);
    }
  }

  return (
    <div className="grid justify-items-start gap-2">
      <button type="button" onClick={executar} disabled={pendente}
        className={sessao === undefined ? "button" : "button button--secondary"}
        aria-label={sessao === undefined ? undefined : "Encerrar acesso de " + nome}>
        {pendente ? "Atualizando…" : sessao === undefined ? "Entrar no painel" : "Encerrar acesso"}
      </button>
      {erro && <p className="form-error" role="alert">{erro}</p>}
    </div>
  );
}

export function AtualizarAcessos() {
  const router = useRouter();
  return <button type="button" className="button button--secondary" onClick={() => router.refresh()}>Atualizar lista</button>;
}

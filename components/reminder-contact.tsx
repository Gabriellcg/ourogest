"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";

export function ReminderContact({ clienteId, telefone, url, recompra }: {
  clienteId: number;
  telefone: string | null;
  url: string | null;
  recompra: boolean;
}) {
  const router = useRouter();
  const [pendente, setPendente] = useState(false);
  const [aviso, setAviso] = useState<{ texto: string; erro: boolean } | null>(null);

  async function atualizar(dados: { acao: "telefone"; telefone: string } | { acao: "contato_recompra" }) {
    setPendente(true);
    setAviso(null);
    try {
      const resposta = await fetch(`/api/clientes/${clienteId}/contato`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(dados),
      });
      const corpo = await resposta.json().catch(() => null);
      if (!resposta.ok) {
        setAviso({ texto: corpo?.error ?? "Não foi possível atualizar o contato.", erro: true });
        return;
      }
      setAviso({ texto: corpo?.message ?? "Contato atualizado.", erro: false });
      router.refresh();
    } catch {
      setAviso({ texto: "A conexão caiu. Tente novamente.", erro: true });
    } finally {
      setPendente(false);
    }
  }

  function salvarTelefone(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const dados = new FormData(event.currentTarget);
    void atualizar({ acao: "telefone", telefone: String(dados.get("telefone") ?? "") });
  }

  return (
    <div className="reminder-contact">
      <div className="reminder-actions">
        {url && <a className="button" href={url} target="_blank" rel="noopener noreferrer">Abrir WhatsApp</a>}
        {recompra && (
          <button className="button button--secondary" type="button" disabled={pendente}
            onClick={() => void atualizar({ acao: "contato_recompra" })}>
            Registrar contato feito
          </button>
        )}
      </div>
      <details className="production-control">
        <summary>{telefone ? "Editar telefone" : "Adicionar telefone"}</summary>
        <form className="tool-fields payment-form" method="post" onSubmit={salvarTelefone}>
          <label>
            <span>Telefone com DDD ou código do país</span>
            <input key={telefone} type="tel" name="telefone" maxLength={30} defaultValue={telefone ?? ""}
              placeholder="(11) 91234-5678" disabled={pendente} />
          </label>
          <button className="button button--secondary" type="submit" disabled={pendente}>Salvar telefone</button>
        </form>
      </details>
      {aviso && <p className={aviso.erro ? "form-error" : "form-success"} role={aviso.erro ? "alert" : "status"}>{aviso.texto}</p>}
    </div>
  );
}

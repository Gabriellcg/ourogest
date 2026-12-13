"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { formasPagamento } from "@/lib/venda";

export function PaymentForm({ vendaId, parcelaId, numero }: { vendaId: number; parcelaId: number; numero: number }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [erro, setErro] = useState("");

  async function registrar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const forma = new FormData(event.currentTarget).get("forma");
    setPending(true);
    setErro("");

    try {
      const response = await fetch(`/api/vendas/${vendaId}/parcelas/${parcelaId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ forma }),
      });
      if (response.ok) {
        router.refresh();
        return;
      }
      const body = await response.json().catch(() => null);
      setErro(body?.error ?? "Não foi possível registrar. Tente novamente.");
    } catch {
      setErro("A conexão caiu. Você pode tentar novamente com a mesma forma.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="tool-fields payment-form" method="post" onSubmit={registrar}>
      <label>
        <span>Forma de pagamento</span>
        <select aria-label={`Forma de pagamento da parcela ${numero}`} name="forma" defaultValue="" disabled={pending} required>
          <option value="" disabled>Selecione</option>
          {Object.entries(formasPagamento).map(([id, rotulo]) => <option key={id} value={id}>{rotulo}</option>)}
        </select>
      </label>
      <button className="button button--secondary" type="submit" disabled={pending}>
        {pending ? "Registrando…" : "Registrar pagamento"}
      </button>
      {erro && <p className="form-error field-wide" role="alert">{erro}</p>}
    </form>
  );
}

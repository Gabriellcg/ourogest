"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import type { Configuracoes } from "@/lib/configuracoes";
import { lerDecimal } from "@/lib/formatacao";

const fields = [
  { name: "cotacao_ouro_24k", label: "Cotação do ouro 24k (R$/g)", mode: "decimal" },
  { name: "mao_de_obra_padrao", label: "Mão de obra padrão (R$)", mode: "decimal" },
  { name: "dias_recompra", label: "Dias para recompra", mode: "numeric" },
  { name: "tolerancia_gramas", label: "Tolerância de peso (g)", mode: "decimal" },
] as const;

export function SettingsForm({ config }: { config: Configuracoes }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{ texto: string; erro: boolean } | null>(null);

  async function salvar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const dados = Object.fromEntries(fields.map(({ name }) => [name, lerDecimal(form.get(name))]));

    setPending(true);
    setMessage(null);
    try {
      const response = await fetch("/api/configuracoes", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(dados),
      });
      const body = await response.json().catch(() => null);

      if (!response.ok) {
        setMessage({ texto: body?.error ?? "Não foi possível salvar. Tente novamente.", erro: true });
        return;
      }

      setMessage({ texto: "Configurações salvas.", erro: false });
      router.refresh();
    } catch {
      setMessage({ texto: "Não foi possível conectar ao OuroGest. Tente novamente.", erro: true });
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="card tool-form settings-card" method="post" onSubmit={salvar} onChange={() => setMessage(null)}>
      <fieldset className="tool-fields" disabled={pending}>
        {fields.map(({ name, label, mode }) => (
          <label key={name}>
            <span>{label}</span>
            <input name={name} inputMode={mode} maxLength={18} required
              defaultValue={mode === "decimal" ? config[name].toFixed(2).replace(".", ",") : config[name]} />
          </label>
        ))}
      </fieldset>
      {message && <p className={message.erro ? "form-error" : "form-success"} role={message.erro ? "alert" : "status"}>{message.texto}</p>}
      <button className="button tool-submit" type="submit" disabled={pending}>
        {pending ? "Salvando…" : "Salvar configurações"}
      </button>
    </form>
  );
}

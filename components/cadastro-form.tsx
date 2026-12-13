"use client";

import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import type { ResultadoCadastro } from "@/app/(app)/cadastros.actions";

export function CadastroForm({
  titulo, botao, salvar, children,
}: {
  titulo?: string;
  botao: string;
  salvar: (form: FormData) => Promise<ResultadoCadastro>;
  children: ReactNode;
}) {
  const [aviso, setAviso] = useState<ResultadoCadastro | null>(null);
  const [pendente, iniciar] = useTransition();

  function enviar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const dados = new FormData(form);
    setAviso(null);

    iniciar(async () => {
      try {
        const resultado = await salvar(dados);
        if (!resultado.erro && titulo) form.reset();
        setAviso(resultado);
      } catch {
        setAviso({ erro: true, texto: "Confira o cadastro antes de tentar novamente." });
      }
    });
  }

  return (
    <form className={titulo ? "card tool-form settings-card" : "grid gap-3 pt-3"} method="post" onSubmit={enviar}>
      {titulo && <h2>{titulo}</h2>}
      <fieldset className="tool-fields" disabled={pendente}>{children}</fieldset>
      {aviso && <p className={aviso.erro ? "form-error" : "form-success"} role={aviso.erro ? "alert" : "status"}>{aviso.texto}</p>}
      <button className="button tool-submit" type="submit" disabled={pendente}>
        {pendente ? "Salvando…" : botao}
      </button>
    </form>
  );
}

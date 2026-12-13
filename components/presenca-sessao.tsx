"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export function PresencaSessao() {
  const router = useRouter();

  useEffect(() => {
    let houveAtividade = false;
    let consultando = false;
    const controller = new AbortController();
    const marcarUso = () => { houveAtividade = true; };
    const verificar = async () => {
      if (document.visibilityState !== "visible" || consultando) return;
      const atividade = houveAtividade;
      houveAtividade = false;
      consultando = true;
      try {
        const resposta = await fetch("/api/acessos/atividade", {
          method: atividade ? "POST" : "GET",
          cache: "no-store",
          signal: controller.signal,
        });
        if (resposta.status === 401) router.replace("/login?motivo=sessao");
        if (resposta.status === 403) router.replace("/assinatura");
        if (resposta.status >= 500 && atividade) marcarUso();
      } catch {
        if (atividade) marcarUso();
      } finally {
        consultando = false;
      }
    };
    const retornar = () => {
      if (document.visibilityState !== "visible") return;
      marcarUso();
      void verificar();
    };

    const eventos = ["pointerdown", "keydown", "scroll"] as const;
    for (const evento of eventos) window.addEventListener(evento, marcarUso, { passive: true, capture: true });
    document.addEventListener("visibilitychange", retornar);
    const timer = window.setInterval(() => void verificar(), 30_000);

    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", retornar);
      for (const evento of eventos) window.removeEventListener(evento, marcarUso, true);
    };
  }, [router]);

  return null;
}

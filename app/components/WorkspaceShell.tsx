import type { ReactNode } from "react";
import { PresencaSessao } from "@/components/presenca-sessao";
import type { getCurrentUser } from "@/lib/auth";
import { diasRestantesTrial } from "@/lib/assinatura";
import Sidebar from "./Sidebar";

export function WorkspaceShell({ user, children }: {
  user: NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <PresencaSessao />
      <Sidebar
        lojaNome={user.loja_nome}
        usuarioNome={user.nome || user.email}
        papel={user.papel}
        telas={user.telas}
        somenteAcessos={!user.acesso_liberado}
        diasRestantesTrial={diasRestantesTrial(user.status_assinatura, user.trial_expira_em)}
      />
      <main className="workspace-content flex-1">{children}</main>
    </div>
  );
}

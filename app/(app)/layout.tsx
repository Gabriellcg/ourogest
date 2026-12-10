import type { ReactNode } from "react";
import Sidebar from "@/app/components/Sidebar";
import { requireOperationalUser } from "@/lib/auth";
import { diasRestantesTrial } from "@/lib/assinatura";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await requireOperationalUser();

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <Sidebar
        lojaNome={user.loja_nome}
        usuarioNome={user.nome || user.email}
        papel={user.papel}
        telas={user.telas}
        diasRestantesTrial={diasRestantesTrial(user.status_assinatura, user.trial_expira_em)}
      />
      <main className="workspace-content flex-1">{children}</main>
    </div>
  );
}

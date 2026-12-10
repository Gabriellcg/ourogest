import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { rotaInicial } from "@/lib/acesso";
import { SettingsForm } from "@/components/settings-form";
import { requireOperationalUser } from "@/lib/auth";
import { lerConfiguracoes } from "@/lib/configuracoes";

export const metadata: Metadata = { title: "Configurações" };

export default async function ConfiguracoesPage() {
  const user = await requireOperationalUser();
  if (user.papel !== "dono") redirect(rotaInicial(user));

  const config = await lerConfiguracoes(user.loja_id);

  return (
    <>
      <header className="workspace-heading">
        <h1>Configurações</h1>
        <p>Defina os valores padrão da sua joalheria.</p>
      </header>
      <SettingsForm config={config} />
    </>
  );
}

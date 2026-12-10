import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { rotaInicial } from "@/lib/acesso";
import { requireOperationalUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Minha conta" };

export default async function ContaPage() {
  const user = await requireOperationalUser();
  if (user.telas.length) redirect(rotaInicial(user));

  return (
    <section className="card dashboard-card">
      <h1>Minha conta</h1>
      <p>Nenhuma tela foi liberada para sua conta. O dono da joalheria pode ajustar seu acesso em Equipe.</p>
    </section>
  );
}

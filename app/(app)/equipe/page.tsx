import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { rotaInicial, telasOperacionais } from "@/lib/acesso";
import { TeamAccess, TeamForm } from "@/components/team-form";
import { EditTeamScreens } from "@/components/team-screens";
import { requireOperationalUser } from "@/lib/auth";
import { equipePorPagina, listarEquipe } from "@/lib/equipe";
import { idNumerico } from "@/lib/venda";

export const metadata: Metadata = { title: "Equipe" };

export default async function EquipePage({ searchParams }: { searchParams: Promise<{ pagina?: string | string[] }> }) {
  const user = await requireOperationalUser();
  if (user.papel !== "dono") redirect(rotaInicial(user));

  const params = await searchParams;
  const numero = typeof params.pagina === "string" ? idNumerico(params.pagina) : null;
  const pagina = numero && numero <= Math.floor(Number.MAX_SAFE_INTEGER / equipePorPagina) ? numero : 1;
  const equipe = await listarEquipe(user.loja_id, pagina);
  const href = (p: number) => ({ pathname: "/equipe", query: { pagina: p } });

  return (
    <>
      <header className="workspace-heading">
        <h1>Equipe</h1>
        <p>Escolha as telas de cada funcionário. Configurações e equipe ficam com o dono.</p>
      </header>
      <TeamForm />
      <section className="card sale-card" aria-labelledby="equipe-title">
        <h2 id="equipe-title">Funcionários</h2>
        {equipe.length ? (
          <ul className="reminder-list">
            {equipe.slice(0, equipePorPagina).map(funcionario => (
              <li className="team-row" key={funcionario.id}>
                <div>
                  <h3>{funcionario.nome || funcionario.email}</h3>
                  {funcionario.nome && <p>{funcionario.email}</p>}
                  <span className={`payment-status${funcionario.ativo ? " payment-status--pago" : ""}`}>
                    {funcionario.ativo ? "Acesso ativo" : "Acesso desativado"}
                  </span>
                </div>
                <TeamAccess id={funcionario.id} nome={funcionario.nome || funcionario.email} ativo={funcionario.ativo} />
                <p className="field-wide">{funcionario.telas.length ? funcionario.telas.map(tela => telasOperacionais[tela].rotulo).join(" · ") : "Nenhuma tela liberada"}</p>
                <EditTeamScreens id={funcionario.id} telas={funcionario.telas} />
              </li>
            ))}
          </ul>
        ) : <p>Nenhum funcionário nesta página.</p>}
        {(pagina > 1 || equipe.length > equipePorPagina) && (
          <nav className="pagination" aria-label="Páginas da equipe">
            {pagina > 1 && <Link className="text-link" href={href(pagina - 1)}>Página anterior</Link>}
            <span>Página {pagina}</span>
            {equipe.length > equipePorPagina && <Link className="text-link" href={href(pagina + 1)}>Próxima página</Link>}
          </nav>
        )}
      </section>
    </>
  );
}

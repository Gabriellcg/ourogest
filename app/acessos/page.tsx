import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { WorkspaceShell } from "@/app/components/WorkspaceShell";
import { AtualizarAcessos, ControleAcesso } from "@/components/controle-acessos";
import { rotaInicial } from "@/lib/acesso";
import { getCurrentUser } from "@/lib/auth";
import { inatividadeMinutos } from "@/lib/planos";
import { listarSessoes } from "@/lib/sessoes-acesso";

export const metadata: Metadata = { title: "Acessos simultâneos" };

const dataHora = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo",
});

export default async function AcessosPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?motivo=sessao");
  if (!user.assinatura_liberada) redirect("/assinatura");
  if (user.papel !== "dono") redirect(user.acesso_liberado ? rotaInicial(user) : "/login");

  const sessoes = await listarSessoes(user.loja_id);
  const vagas = user.limite_acessos;

  return (
    <WorkspaceShell user={user}>
      <header className="workspace-heading heading-actions">
        <div className="workspace-heading">
          <h1>Acessos simultâneos</h1>
          <p aria-live="polite">{sessoes.length} de {vagas} {vagas === 1 ? "acesso em uso" : "acessos em uso"}</p>
        </div>
        {user.acesso_liberado
          ? <Link href={rotaInicial(user)} className="button button--secondary">Voltar ao painel</Link>
          : <ControleAcesso />}
      </header>
      {!user.acesso_liberado &&
        <p>Você está na área de gestão. Libere uma vaga ou aguarde uma sessão terminar para entrar no painel.</p>}
      <section className="card sale-card" aria-labelledby="sessoes-title">
        <div className="heading-actions">
          <div className="workspace-heading">
            <h2 id="sessoes-title">Usuários conectados</h2>
            <p>{user.status_assinatura === "trial" ? "Teste grátis de 7 dias" : vagas === 1 ? "Plano de 1 acesso" : "Plano de " + vagas + " acessos"}</p>
          </div>
          <AtualizarAcessos />
        </div>
        {sessoes.length ? (
          <ul className="reminder-list">
            {sessoes.map(sessao => (
              <li key={sessao.id} className="reminder-row-heading">
                <div>
                  <h3>{sessao.nome}{sessao.id === user.sessao_id ? " · Sua sessão" : ""}</h3>
                  {sessao.email !== sessao.nome && <p>{sessao.email}</p>}
                  <p>{sessao.papel === "dono" ? "Dono" : "Funcionário"} · Última atividade {dataHora.format(sessao.visto_em)}</p>
                </div>
                {sessao.id !== user.sessao_id && <ControleAcesso sessao={sessao.id} nome={sessao.nome} />}
              </li>
            ))}
          </ul>
        ) : <p>Nenhuma vaga em uso.</p>}
        <p>Uma vaga é liberada ao sair ou após {inatividadeMinutos} minutos sem atividade.</p>
      </section>
    </WorkspaceShell>
  );
}

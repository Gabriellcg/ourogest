import { cache } from "react";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import type { RowDataPacket } from "mysql2/promise";
import { idsTelas, interpretarTelas, rotaInicial, temTela, type Tela } from "./acesso";
import { bancoIndisponivel, query } from "./db";
import { getSession } from "./session";
import { limiteAcessos, type PlanoAcessos } from "./planos";
import { hashTokenSessao, janelaSessao, marcarAtividade } from "./sessoes-acesso";

export interface SessionUser {
  id: number;
  loja_id: number;
  nome: string;
  email: string;
  loja_nome: string;
  papel: "dono" | "funcionario";
  status_assinatura: "trial" | "ativa" | "vencida" | "bloqueada";
  trial_expira_em: string | null;
}

interface CurrentUser extends SessionUser {
  acesso_liberado: boolean;
  assinatura_liberada: boolean;
  limite_acessos: PlanoAcessos;
  sessao_id: number;
  telas: Tela[];
}

interface CurrentUserRow extends RowDataPacket, Omit<SessionUser, "trial_expira_em"> {
  trial_expira_em: Date | null;
  assinatura_liberada: 0 | 1;
  usa_vaga: 0 | 1;
  plano_acessos: PlanoAcessos;
  sessao_id: number;
  telas_acesso: unknown;
}

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export const getIdentidadeAtual = cache(async (): Promise<CurrentUser | null> => {
  const { user } = await getSession();
  if (!user?.token) return null;

  const [row] = await query<CurrentUserRow[]>(
    `SELECT u.id, u.loja_id, COALESCE(u.nome, '') AS nome, u.email, u.papel, u.telas_acesso,
            l.nome AS loja_nome, a.status_assinatura, a.trial_expira_em, a.acesso_liberado AS assinatura_liberada,
            l.plano_acessos, s.id AS sessao_id, s.usa_vaga
       FROM usuarios u
       JOIN lojas l ON l.id = u.loja_id
       JOIN lojas_acesso a ON a.loja_id = l.id
       JOIN sessoes_acesso s ON s.loja_id = u.loja_id AND s.usuario_id = u.id
      WHERE u.id = ? AND u.loja_id = ? AND u.ativo = 1 AND s.token_hash = ? AND ${janelaSessao}`,
    [user.id, user.loja_id, hashTokenSessao(user.token)],
  );

  if (!row) return null;

  const { telas_acesso, usa_vaga, plano_acessos, assinatura_liberada, ...dados } = row;
  return {
    ...dados,
    telas: dados.papel === "dono" ? [...idsTelas] : interpretarTelas(telas_acesso),
    trial_expira_em: row.trial_expira_em?.toISOString() ?? null,
    assinatura_liberada: assinatura_liberada === 1,
    acesso_liberado: assinatura_liberada === 1 && usa_vaga === 1,
    limite_acessos: limiteAcessos(row.status_assinatura, plano_acessos),
  };
});

export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const user = await getIdentidadeAtual();
  if (user?.assinatura_liberada) await marcarAtividade(user.loja_id, user.sessao_id);
  return user;
});

export async function requireAuth(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw new Error("Não autorizado");
  return user;
}

export async function requireOperationalUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!user.assinatura_liberada) redirect("/assinatura");
  if (!user.acesso_liberado) redirect(user.papel === "dono" ? "/acessos" : "/login");
  return user;
}

export async function requireTela(tela: Tela): Promise<CurrentUser> {
  const user = await requireOperationalUser();
  if (!temTela(user, tela)) redirect(rotaInicial(user));
  return user;
}

export async function redirecionarUsuarioLogado() {
  const user = await getCurrentUser().catch(error => {
    if (bancoIndisponivel(error)) return null;
    throw error;
  });
  if (!user) return;
  if (!user.assinatura_liberada) redirect("/assinatura");
  if (user.acesso_liberado) redirect(rotaInicial(user));
  if (user.papel === "dono") redirect("/acessos");
}

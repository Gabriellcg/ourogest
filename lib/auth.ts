import { cache } from "react";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import type { RowDataPacket } from "mysql2/promise";
import { idsTelas, interpretarTelas, rotaInicial, temTela, type Tela } from "./acesso";
import { bancoIndisponivel, query } from "./db";
import { getSession } from "./session";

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
  telas: Tela[];
}

interface CurrentUserRow extends RowDataPacket, Omit<CurrentUser, "trial_expira_em" | "acesso_liberado" | "telas"> {
  trial_expira_em: Date | null;
  acesso_liberado: number;
  telas_acesso: unknown;
}

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const { user } = await getSession();
  if (!user) return null;

  const [row] = await query<CurrentUserRow[]>(
    `SELECT u.id, u.loja_id, COALESCE(u.nome, '') AS nome, u.email, u.papel, u.telas_acesso,
            l.nome AS loja_nome, a.status_assinatura, a.trial_expira_em, a.acesso_liberado
       FROM usuarios u
       JOIN lojas l ON l.id = u.loja_id
       JOIN lojas_acesso a ON a.loja_id = l.id
      WHERE u.id = ? AND u.loja_id = ? AND u.ativo = 1`,
    [user.id, user.loja_id],
  );

  if (!row) return null;

  const { telas_acesso, ...dados } = row;
  return {
    ...dados,
    telas: dados.papel === "dono" ? [...idsTelas] : interpretarTelas(telas_acesso),
    trial_expira_em: row.trial_expira_em?.toISOString() ?? null,
    acesso_liberado: row.acesso_liberado === 1,
  };
});

export async function requireAuth(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw new Error("Não autorizado");
  return user;
}

export async function requireOperationalUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!user.acesso_liberado) redirect("/assinatura");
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
  if (user) redirect(user.acesso_liberado ? rotaInicial(user) : "/assinatura");
}

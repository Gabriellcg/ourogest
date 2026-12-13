import { createHash, randomBytes } from "node:crypto";
import type { PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import type { StatusAssinatura } from "./assinatura";
import { execute, query, withTransaction } from "./db";
import { duracaoSessaoSegundos, inatividadeMinutos, limiteAcessos, type PlanoAcessos } from "./planos";
import type { CredencialSessao } from "./session";

export const janelaSessao = `s.expira_em > UTC_TIMESTAMP(6)
  AND s.visto_em > TIMESTAMPADD(MINUTE, -${inatividadeMinutos}, UTC_TIMESTAMP(6))`;

interface LojaSessao extends RowDataPacket {
  status_assinatura: StatusAssinatura;
  plano_acessos: PlanoAcessos;
  acesso_liberado: 0 | 1;
}

interface UsuarioSessao extends RowDataPacket {
  papel: "dono" | "funcionario";
}

interface SessaoRow extends RowDataPacket {
  id: number;
  usa_vaga: 0 | 1;
}

interface TotalSessoes extends RowDataPacket {
  ocupadas: number;
}

interface SessaoListada extends RowDataPacket {
  id: number;
  nome: string;
  email: string;
  papel: "dono" | "funcionario";
  visto_em: Date;
}

type ResultadoLogin =
  | { tipo: "invalido" }
  | { tipo: "lotado"; ocupadas: number; limite: PlanoAcessos }
  | { tipo: "operacional" | "gestao" | "assinatura"; credencial: CredencialSessao };

export function credencialNova(lojaId: number, usuarioId: number): CredencialSessao {
  return { loja_id: lojaId, id: usuarioId, token: randomBytes(32).toString("hex") };
}

export function hashTokenSessao(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function inserirSessao(conn: PoolConnection, credencial: CredencialSessao, usaVaga: boolean) {
  await conn.execute(
    `INSERT INTO sessoes_acesso (loja_id, usuario_id, token_hash, usa_vaga, visto_em, expira_em)
     VALUES (?, ?, ?, ?, UTC_TIMESTAMP(6), TIMESTAMPADD(SECOND, ?, UTC_TIMESTAMP(6)))`,
    [credencial.loja_id, credencial.id, hashTokenSessao(credencial.token), Number(usaVaga), duracaoSessaoSegundos],
  );
}

async function bloquearLoja(conn: PoolConnection, lojaId: number) {
  // Toda atribuição de vaga usa este bloqueio, do login à entrada do dono pelo painel de acessos.
  const [[loja]] = await conn.execute<LojaSessao[]>(
    `SELECT l.plano_acessos, a.acesso_liberado, a.status_assinatura
       FROM lojas l JOIN lojas_acesso a ON a.loja_id = l.id
      WHERE l.id = ? FOR UPDATE`,
    [lojaId],
  );
  return loja;
}

async function contarVagas(conn: PoolConnection, lojaId: number, ignorarUsuario: number) {
  const [[row]] = await conn.execute<TotalSessoes[]>(
    `SELECT COUNT(*) AS ocupadas
       FROM sessoes_acesso s JOIN usuarios u ON u.loja_id = s.loja_id AND u.id = s.usuario_id
      WHERE s.loja_id = ? AND s.usuario_id <> ? AND s.usa_vaga = 1 AND u.ativo = 1 AND ${janelaSessao}`,
    [lojaId, ignorarUsuario],
  );
  return row.ocupadas;
}

export function abrirSessao(lojaId: number, usuarioId: number): Promise<ResultadoLogin> {
  return withTransaction(async conn => {
    const loja = await bloquearLoja(conn, lojaId);
    if (!loja) return { tipo: "invalido" };
    const [[usuario]] = await conn.execute<UsuarioSessao[]>(
      "SELECT papel FROM usuarios WHERE loja_id = ? AND id = ? AND ativo = 1 FOR UPDATE",
      [lojaId, usuarioId],
    );
    if (!usuario) return { tipo: "invalido" };

    let tipo: "operacional" | "gestao" | "assinatura" = "assinatura";
    if (loja.acesso_liberado) {
      const limite = limiteAcessos(loja.status_assinatura, loja.plano_acessos);
      const ocupadas = await contarVagas(conn, lojaId, usuarioId);
      if (ocupadas >= limite && usuario.papel !== "dono") return { tipo: "lotado", limite, ocupadas };
      tipo = ocupadas < limite ? "operacional" : "gestao";
    }

    const credencial = credencialNova(lojaId, usuarioId);
    await conn.execute("DELETE FROM sessoes_acesso WHERE loja_id = ? AND usuario_id = ?", [lojaId, usuarioId]);
    await inserirSessao(conn, credencial, tipo === "operacional");
    return { tipo, credencial };
  });
}

type ResultadoVaga = { tipo: "invalida" | "assinatura" | "liberada" }
  | { tipo: "lotado"; ocupadas: number; limite: PlanoAcessos };

export function ocuparVagaDono(lojaId: number, usuarioId: number, sessaoId: number): Promise<ResultadoVaga> {
  return withTransaction(async conn => {
    const loja = await bloquearLoja(conn, lojaId);
    if (!loja?.acesso_liberado) return { tipo: "assinatura" };
    const [[sessao]] = await conn.execute<SessaoRow[]>(
      `SELECT s.id, s.usa_vaga
         FROM sessoes_acesso s JOIN usuarios u ON u.loja_id = s.loja_id AND u.id = s.usuario_id
        WHERE s.loja_id = ? AND s.usuario_id = ? AND s.id = ? AND u.ativo = 1 AND u.papel = 'dono'
          AND ${janelaSessao} FOR UPDATE`,
      [lojaId, usuarioId, sessaoId],
    );
    if (!sessao) return { tipo: "invalida" };
    if (sessao.usa_vaga) return { tipo: "liberada" };

    const limite = limiteAcessos(loja.status_assinatura, loja.plano_acessos);
    const ocupadas = await contarVagas(conn, lojaId, usuarioId);
    if (ocupadas >= limite) return { tipo: "lotado", limite, ocupadas };
    const [atualizada] = await conn.execute<ResultSetHeader>(
      `UPDATE sessoes_acesso s SET s.usa_vaga = 1, s.visto_em = UTC_TIMESTAMP(6)
        WHERE s.loja_id = ? AND s.id = ? AND ${janelaSessao}`,
      [lojaId, sessaoId],
    );
    return { tipo: atualizada.affectedRows ? "liberada" : "invalida" };
  });
}

export async function marcarAtividade(lojaId: number, sessaoId: number) {
  await execute(
    `UPDATE sessoes_acesso s SET s.visto_em = UTC_TIMESTAMP(6)
      WHERE s.loja_id = ? AND s.id = ? AND ${janelaSessao}
        AND s.visto_em <= TIMESTAMPADD(SECOND, -30, UTC_TIMESTAMP(6))`,
    [lojaId, sessaoId],
  );
}

export function listarSessoes(lojaId: number) {
  return query<SessaoListada[]>(
    `SELECT s.id, COALESCE(NULLIF(u.nome, ''), u.email) AS nome, u.email, u.papel, s.visto_em
       FROM sessoes_acesso s JOIN usuarios u ON u.loja_id = s.loja_id AND u.id = s.usuario_id
      WHERE s.loja_id = ? AND u.ativo = 1 AND s.usa_vaga = 1 AND ${janelaSessao}
      ORDER BY s.visto_em DESC, s.id DESC`,
    [lojaId],
  );
}

export async function encerrarSessaoDono(lojaId: number, usuarioId: number, sessaoId: number) {
  const resultado = await execute(
    "DELETE FROM sessoes_acesso WHERE loja_id = ? AND id = ? AND usuario_id <> ? AND usa_vaga = 1",
    [lojaId, sessaoId, usuarioId],
  );
  return resultado.affectedRows > 0;
}

export async function encerrarSessaoPropria(credencial: CredencialSessao) {
  await execute(
    "DELETE FROM sessoes_acesso WHERE loja_id = ? AND usuario_id = ? AND token_hash = ?",
    [credencial.loja_id, credencial.id, hashTokenSessao(credencial.token)],
  );
}

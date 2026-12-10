import type { RowDataPacket } from "mysql2/promise";
import { z } from "zod";
import { idsTelas, interpretarTelas, type Tela } from "./acesso";
import { hashPassword } from "./auth";
import { query, execute } from "./db";

interface FuncionarioRow extends RowDataPacket {
  id: number;
  nome: string | null;
  email: string;
  ativo: 0 | 1;
  telas_acesso: unknown;
}

export const equipePorPagina = 20;
export const telasSchema = z.array(z.enum(idsTelas)).max(idsTelas.length);

export async function listarEquipe(lojaId: number, pagina: number) {
  const rows = await query<FuncionarioRow[]>(
    `SELECT id, nome, email, ativo, telas_acesso FROM usuarios WHERE loja_id = ? AND papel = 'funcionario'
      ORDER BY ativo DESC, nome, id LIMIT ? OFFSET ?`,
    [lojaId, equipePorPagina + 1, (pagina - 1) * equipePorPagina],
  );

  return rows.map(({ id, nome, email, ativo, telas_acesso }) => ({
    id, nome, email, ativo: ativo === 1, telas: interpretarTelas(telas_acesso),
  }));
}

export async function criarFuncionario(lojaId: number, dados: { nome: string; email: string; senha: string; telas?: Tela[] }) {
  const { nome, email, senha, telas } = dados;
  const senhaHash = await hashPassword(senha);
  const result = await execute(
    "INSERT INTO usuarios (loja_id, nome, email, senha_hash, papel, telas_acesso) VALUES (?, ?, ?, ?, 'funcionario', ?)",
    [lojaId, nome, email.toLowerCase(), senhaHash, JSON.stringify(interpretarTelas(telas ?? null))],
  );
  return result.insertId;
}

export async function definirAcessoFuncionario(
  lojaId: number, usuarioId: number, dados: { ativo?: boolean; telas?: Tela[] },
) {
  const ativo = dados.ativo === undefined ? null : Number(dados.ativo);
  const telas = dados.telas === undefined ? null : JSON.stringify(interpretarTelas(dados.telas));
  const result = await execute(
    `UPDATE usuarios SET ativo = COALESCE(?, ativo), telas_acesso = COALESCE(?, telas_acesso)
      WHERE loja_id = ? AND id = ? AND papel = 'funcionario'`,
    [ativo, telas, lojaId, usuarioId],
  );
  if (result.affectedRows > 0) return true;

  const [row] = await query<RowDataPacket[]>(
    "SELECT id FROM usuarios WHERE loja_id = ? AND id = ? AND papel = 'funcionario'",
    [lojaId, usuarioId],
  );
  return Boolean(row);
}

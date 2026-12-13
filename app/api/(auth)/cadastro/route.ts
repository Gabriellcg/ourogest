import { NextResponse } from "next/server";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { z } from "zod";
import { credenciaisCadastro } from "@/lib/credenciais";
import { type SessionUser, hashPassword } from "@/lib/auth";
import { bancoIndisponivel, mensagemBancoIndisponivel, withTransaction } from "@/lib/db";
import { getSession, type CredencialSessao } from "@/lib/session";
import { credencialNova, inserirSessao } from "@/lib/sessoes-acesso";

const cadastroSchema = credenciaisCadastro.extend({
  loja_nome: z.string().trim().min(2, "O nome da joalheria deve ter pelo menos 2 caracteres").max(150),
});

interface LojaRow extends RowDataPacket {
  status_assinatura: SessionUser["status_assinatura"];
  trial_expira_em: Date;
}

export async function POST(request: Request) {
  try {
    const validacao = cadastroSchema.safeParse(await request.json().catch(() => null));
    if (!validacao.success) {
      return NextResponse.json(
        { error: validacao.error.issues[0].message },
        { status: 400 },
      );
    }

    const { loja_nome, nome, email, senha } = validacao.data;
    const emailFormatado = email.toLowerCase();
    const session = await getSession();
    const senhaHash = await hashPassword(senha);

    const { user, credencial } = await withTransaction<{ user: SessionUser; credencial: CredencialSessao }>(async (conn) => {
      const [loja] = await conn.execute<ResultSetHeader>(
        "INSERT INTO lojas (nome) VALUES (?)",
        [loja_nome],
      );
      const lojaId = loja.insertId;

      const [usuario] = await conn.execute<ResultSetHeader>(
        "INSERT INTO usuarios (loja_id, nome, email, senha_hash, papel) VALUES (?, ?, ?, ?, 'dono')",
        [lojaId, nome, emailFormatado, senhaHash],
      );
      await conn.execute("INSERT INTO configuracoes (loja_id) VALUES (?)", [lojaId]);

      const [[assinatura]] = await conn.execute<LojaRow[]>(
        "SELECT status_assinatura, trial_expira_em FROM lojas WHERE id = ?",
        [lojaId],
      );
      const credencial = credencialNova(lojaId, usuario.insertId);
      await inserirSessao(conn, credencial, true);

      return {
        credencial,
        user: {
          id: usuario.insertId,
          loja_id: lojaId,
          nome,
          email: emailFormatado,
          loja_nome,
          papel: "dono",
          status_assinatura: assinatura.status_assinatura,
          trial_expira_em: assinatura.trial_expira_em.toISOString(),
        },
      };
    });

    session.user = credencial;
    await session.save();

    return NextResponse.json({ message: "Conta criada com sucesso!", user }, { status: 201 });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "ER_DUP_ENTRY") {
      return NextResponse.json(
        { error: "Este e-mail já está cadastrado no sistema." },
        { status: 409 },
      );
    }

    console.error("Erro ao cadastrar loja", error);
    if (bancoIndisponivel(error)) {
      return NextResponse.json({ error: mensagemBancoIndisponivel }, { status: 503 });
    }
    return NextResponse.json(
      { error: "Erro interno ao criar a conta. Tente novamente." },
      { status: 500 },
    );
  }
}

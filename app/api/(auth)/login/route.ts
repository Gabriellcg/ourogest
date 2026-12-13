import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { z } from "zod";
import { type SessionUser, verifyPassword } from "@/lib/auth";
import { bancoIndisponivel, mensagemBancoIndisponivel, query } from "@/lib/db";
import { getSession } from "@/lib/session";
import { mensagemLimite } from "@/lib/planos";
import { abrirSessao } from "@/lib/sessoes-acesso";

const loginSchema = z.object({
  email: z.string().trim().max(190).email("Informe um e-mail válido"),
  senha: z.string().min(1, "Informe a senha"),
});

interface UsuarioLojaRow extends RowDataPacket, Omit<SessionUser, "trial_expira_em"> {
  senha_hash: string;
  trial_expira_em: Date | null;
}

export async function POST(request: Request) {
  try {
    const validacao = loginSchema.safeParse(await request.json().catch(() => null));
    if (!validacao.success) {
      return NextResponse.json(
        { error: validacao.error.issues[0].message },
        { status: 400 },
      );
    }

    const { email, senha } = validacao.data;
    const [usuario] = await query<UsuarioLojaRow[]>(
      `SELECT u.id, u.loja_id, COALESCE(u.nome, '') AS nome, u.email, u.senha_hash,
              u.papel, l.nome AS loja_nome, l.status_assinatura, l.trial_expira_em
         FROM usuarios u
         JOIN lojas l ON l.id = u.loja_id
        WHERE u.email = ? AND u.ativo = 1
        LIMIT 1`,
      [email.toLowerCase()],
    );

    if (!usuario || !(await verifyPassword(senha, usuario.senha_hash))) {
      return NextResponse.json({ error: "E-mail ou senha incorretos." }, { status: 401 });
    }

    const user: SessionUser = {
      id: usuario.id,
      loja_id: usuario.loja_id,
      nome: usuario.nome,
      email: usuario.email,
      loja_nome: usuario.loja_nome,
      papel: usuario.papel,
      status_assinatura: usuario.status_assinatura,
      trial_expira_em: usuario.trial_expira_em?.toISOString() ?? null,
    };

    const resultado = await abrirSessao(user.loja_id, user.id);
    if (resultado.tipo === "invalido") {
      return NextResponse.json({ error: "E-mail ou senha incorretos." }, { status: 401 });
    }
    if (resultado.tipo === "lotado") {
      return NextResponse.json({
        error: mensagemLimite(resultado.ocupadas, resultado.limite),
        ocupadas: resultado.ocupadas,
        limite: resultado.limite,
      }, { status: 409 });
    }
    const session = await getSession();
    session.user = resultado.credencial;
    await session.save();

    const destino = { operacional: "/dashboard", gestao: "/acessos", assinatura: "/assinatura" }[resultado.tipo];
    return NextResponse.json({ message: "Login feito com sucesso!", user, destino });
  } catch (error) {
    console.error("Erro ao fazer login", error);
    if (bancoIndisponivel(error)) {
      return NextResponse.json({ error: mensagemBancoIndisponivel }, { status: 503 });
    }
    return NextResponse.json(
      { error: "Erro interno ao processar o login. Tente novamente." },
      { status: 500 },
    );
  }
}

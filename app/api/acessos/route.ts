import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { mensagemLimite } from "@/lib/planos";
import { encerrarSessaoDono, ocuparVagaDono } from "@/lib/sessoes-acesso";

const acaoSchema = z.discriminatedUnion("acao", [
  z.object({ acao: z.literal("ocupar") }),
  z.object({ acao: z.literal("encerrar"), id: z.int().positive() }),
]);

export async function POST(request: Request) {
  try {
    if (!request.headers.get("content-type")?.includes("application/json")) {
      return NextResponse.json({ error: "Envie os dados em JSON." }, { status: 415 });
    }
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Entre na sua conta novamente." }, { status: 401 });
    if (!user.assinatura_liberada || user.papel !== "dono") {
      return NextResponse.json({ error: "A gestão de acessos é restrita ao dono da loja." }, { status: 403 });
    }
    const acao = acaoSchema.safeParse(await request.json().catch(() => null));
    if (!acao.success) return NextResponse.json({ error: "Informe uma ação válida." }, { status: 400 });

    if (acao.data.acao === "encerrar") {
      const encerrada = await encerrarSessaoDono(user.loja_id, user.id, acao.data.id);
      return NextResponse.json({ mensagem: encerrada ? "Acesso encerrado. A vaga está disponível." : "Esta sessão já foi encerrada." });
    }

    const resultado = await ocuparVagaDono(user.loja_id, user.id, user.sessao_id);
    if (resultado.tipo === "lotado") {
      return NextResponse.json({ error: mensagemLimite(resultado.ocupadas, resultado.limite) }, { status: 409 });
    }
    if (resultado.tipo === "invalida") {
      return NextResponse.json({ error: "Entre na sua conta novamente." }, { status: 401 });
    }
    if (resultado.tipo === "assinatura") {
      return NextResponse.json({ error: "Verifique sua assinatura." }, { status: 403 });
    }
    return NextResponse.json({ mensagem: "Vaga reservada." });
  } catch (error) {
    console.error("Erro ao gerenciar acessos", error);
    return NextResponse.json({ error: "Não foi possível atualizar os acessos." }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { temTela } from "@/lib/acesso";
import { vendaSchema } from "@/lib/venda";
import { criarVenda, ErroVenda } from "@/lib/vendas";

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Entre na sua conta." }, { status: 401 });
    if (!user.acesso_liberado) return NextResponse.json({ error: "Verifique sua assinatura." }, { status: 403 });
    if (!temTela(user, "vendas")) return NextResponse.json({ error: "Sua conta não tem acesso a essa tela." }, { status: 403 });

    const dados = vendaSchema.safeParse(await request.json().catch(() => null));
    if (!dados.success) {
      const issue = dados.error.issues[0];
      return NextResponse.json(
        { error: issue?.path.length ? issue.message : "Confira os dados da venda." },
        { status: 400 },
      );
    }

    const id = await criarVenda(user.loja_id, user.id, dados.data);

    return NextResponse.json({ id }, { status: 201 });
  } catch (error) {
    if (error instanceof ErroVenda) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("Erro ao criar a venda", error);
    return NextResponse.json({ error: "Não foi possível registrar a venda." }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { temTela } from "@/lib/acesso";
import { ErroProducao, moverPeca, simularPeso } from "@/lib/ordens-producao";
import { producaoSchema } from "@/lib/producao";
import { idNumerico } from "@/lib/venda";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Entre na sua conta." }, { status: 401 });
    if (!user.acesso_liberado) return NextResponse.json({ error: "Verifique sua assinatura." }, { status: 403 });
    if (!temTela(user, "producao")) return NextResponse.json({ error: "Sua conta não tem acesso a essa tela." }, { status: 403 });

    const id = idNumerico((await params).id);
    if (!id) return NextResponse.json({ error: "Venda não encontrada." }, { status: 404 });

    const dados = producaoSchema.safeParse(await request.json().catch(() => null));
    if (!dados.success) {
      const erro = dados.error.issues[0];
      return NextResponse.json({ error: erro?.path.length ? erro.message : "Confira os dados da produção." }, { status: 400 });
    }

    if (dados.data.acao === "simular") {
      const previa = await simularPeso(user.loja_id, id, dados.data.atual, dados.data.gramas);
      return NextResponse.json({ previa });
    }

    await moverPeca(user.loja_id, id, user.id, dados.data);
    return NextResponse.json({ message: "Etapa atualizada." });
  } catch (error) {
    if (error instanceof ErroProducao) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Erro ao atualizar a produção", error);
    return NextResponse.json({ error: "Não foi possível atualizar a produção." }, { status: 500 });
  }
}

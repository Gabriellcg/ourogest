import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { idNumerico, pagamentoSchema } from "@/lib/venda";
import { registrarPagamento } from "@/lib/vendas";

export async function POST(request: Request, { params }: { params: Promise<{ id: string; parcelaId: string }> }) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Entre na sua conta." }, { status: 401 });
    if (!user.acesso_liberado) return NextResponse.json({ error: "Verifique sua assinatura." }, { status: 403 });

    const { id, parcelaId } = await params;
    const venda = idNumerico(id);
    const parcela = idNumerico(parcelaId);
    if (!venda || !parcela) return NextResponse.json({ error: "Parcela não encontrada." }, { status: 404 });

    const dados = pagamentoSchema.safeParse(await request.json().catch(() => null));
    if (!dados.success) {
      return NextResponse.json({ error: "Selecione a forma de pagamento." }, { status: 400 });
    }

    const resultado = await registrarPagamento(user.loja_id, venda, parcela, dados.data.forma, user);
    if (resultado === "sem_acesso") {
      return NextResponse.json({ error: "Sua conta não tem acesso a essa venda." }, { status: 403 });
    }
    if (resultado === "nao_encontrado") {
      return NextResponse.json({ error: "Parcela não encontrada." }, { status: 404 });
    }
    if (resultado === "conflito") {
      return NextResponse.json({ error: "A parcela já tem um pagamento registrado." }, { status: 409 });
    }
    return NextResponse.json({ message: "Pagamento registrado." });
  } catch (error) {
    console.error("Erro ao registrar o pagamento", error);
    return NextResponse.json({ error: "Não foi possível registrar o pagamento. Tente novamente." }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { configuracoesSchema, gravarConfiguracoes } from "@/lib/configuracoes";

export async function PUT(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Entre na sua conta para continuar." }, { status: 401 });
    if (!user.acesso_liberado || user.papel !== "dono") {
      return NextResponse.json({ error: "Sua conta não pode alterar as configurações." }, { status: 403 });
    }

    const dados = configuracoesSchema.safeParse(await request.json().catch(() => null));
    if (!dados.success) {
      const error = dados.error.issues[0];
      return NextResponse.json(
        { error: error?.path.length ? error.message : "Confira os dados das configurações." },
        { status: 400 },
      );
    }

    await gravarConfiguracoes(user.loja_id, dados.data);
    return NextResponse.json({ message: "Configurações salvas." });
  } catch (error) {
    console.error("Erro ao salvar as configurações", error);
    return NextResponse.json({ error: "Não foi possível salvar. Tente novamente." }, { status: 500 });
  }
}

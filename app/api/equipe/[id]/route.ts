import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { definirAcessoFuncionario, telasSchema } from "@/lib/equipe";
import { idNumerico } from "@/lib/venda";

const acessoSchema = z.object({ ativo: z.boolean().optional(), telas: telasSchema.optional() })
  .refine(dados => dados.ativo !== undefined || dados.telas !== undefined);

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Entre na sua conta." }, { status: 401 });
    if (!user.acesso_liberado || user.papel !== "dono") {
      return NextResponse.json({ error: "A gestão da equipe é restrita ao dono da joalheria." }, { status: 403 });
    }

    const id = idNumerico((await params).id);
    if (!id) return NextResponse.json({ error: "Funcionário não encontrado." }, { status: 404 });
    const dados = acessoSchema.safeParse(await request.json().catch(() => null));
    if (!dados.success) return NextResponse.json({ error: "Informe a situação do acesso ou as telas liberadas." }, { status: 400 });

    if (!(await definirAcessoFuncionario(user.loja_id, id, dados.data))) {
      return NextResponse.json({ error: "Funcionário não encontrado." }, { status: 404 });
    }
    return NextResponse.json({ message: dados.data.ativo === undefined ? "Telas atualizadas." : dados.data.ativo ? "Acesso ativado." : "Acesso desativado." });
  } catch (error) {
    console.error("Erro ao atualizar acesso do funcionário", error);
    return NextResponse.json({ error: "Não foi possível atualizar o acesso." }, { status: 500 });
  }
}

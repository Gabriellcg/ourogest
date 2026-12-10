import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { credenciaisCadastro } from "@/lib/credenciais";
import { criarFuncionario, telasSchema } from "@/lib/equipe";

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Entre na sua conta." }, { status: 401 });
    if (!user.acesso_liberado || user.papel !== "dono") {
      return NextResponse.json({ error: "A gestão da equipe é restrita ao dono da joalheria." }, { status: 403 });
    }

    const dados = credenciaisCadastro.extend({ telas: telasSchema.optional() }).safeParse(await request.json().catch(() => null));
    if (!dados.success) {
      const issue = dados.error.issues[0];
      return NextResponse.json({ error: issue?.path.length ? issue.message : "Confira os dados do funcionário." }, { status: 400 });
    }

    const id = await criarFuncionario(user.loja_id, dados.data);
    return NextResponse.json({ id }, { status: 201 });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "ER_DUP_ENTRY") {
      return NextResponse.json({ error: "Este e-mail já está em uso." }, { status: 409 });
    }
    console.error("Erro ao cadastrar funcionário", error);
    return NextResponse.json({ error: "Não foi possível cadastrar o funcionário." }, { status: 500 });
  }
}

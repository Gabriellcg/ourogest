import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { temTela } from "@/lib/acesso";
import { alterarContato } from "@/lib/lembretes";
import { idNumerico } from "@/lib/venda";
import { numeroWhatsApp } from "@/lib/whatsapp";

const contatoSchema = z.discriminatedUnion("acao", [
  z.object({ acao: z.literal("contato_recompra") }),
  z.object({
    acao: z.literal("telefone"),
    telefone: z.string().trim().max(30).transform((texto, ctx) => {
      if (!texto) return null;
      const numero = numeroWhatsApp(texto);
      if (!numero) {
        ctx.addIssue({ code: "custom", message: "Informe um telefone brasileiro com DDD ou um número com código do país." });
        return z.NEVER;
      }
      return `+${numero}`;
    }),
  }),
]);

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Entre na sua conta." }, { status: 401 });
    if (!user.acesso_liberado) return NextResponse.json({ error: "Verifique sua assinatura." }, { status: 403 });
    if (!temTela(user, "lembretes")) return NextResponse.json({ error: "Sua conta não tem acesso a essa tela." }, { status: 403 });

    const id = idNumerico((await params).id);
    if (!id) return NextResponse.json({ error: "Cliente não encontrado." }, { status: 404 });

    const dados = contatoSchema.safeParse(await request.json().catch(() => null));
    if (!dados.success) {
      const issue = dados.error.issues[0];
      return NextResponse.json({ error: issue?.code === "custom" ? issue.message : "Confira os dados do contato." }, { status: 400 });
    }

    if (!(await alterarContato(user.loja_id, id, dados.data))) {
      return NextResponse.json({ error: "Cliente não encontrado." }, { status: 404 });
    }

    return NextResponse.json({ message: dados.data.acao === "telefone" ? "Telefone atualizado." : "Contato registrado." });
  } catch (error) {
    console.error("Erro ao atualizar o contato do cliente", error);
    return NextResponse.json({ error: "Não foi possível atualizar o contato." }, { status: 500 });
  }
}

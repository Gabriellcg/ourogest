import { getCurrentUser, getIdentidadeAtual } from "@/lib/auth";

async function estadoSessao(atividade: boolean) {
  const user = await (atividade ? getCurrentUser() : getIdentidadeAtual());
  const status = !user ? 401 : user.assinatura_liberada ? 204 : 403;
  return new Response(null, { status, headers: { "Cache-Control": "no-store" } });
}

export async function GET() {
  return estadoSessao(false);
}

export async function POST() {
  return estadoSessao(true);
}

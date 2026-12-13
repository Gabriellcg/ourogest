import { getIronSession, nextProxyCookies } from "iron-session";
import { type NextRequest, NextResponse } from "next/server";
import { type SessionData, sessionOptions } from "./lib/session";

export async function proxy(request: NextRequest) {
  const response = NextResponse.next();
  const session = await getIronSession<SessionData>(
    nextProxyCookies(request, response),
    sessionOptions,
  );

  if (!session.user?.token) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  return response;
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/conta/:path*",
    "/calculadora/:path*",
    "/producao/:path*",
    "/lembretes/:path*",
    "/clientes/:path*",
    "/produtos/:path*",
    "/pronta-entrega/:path*",
    "/vendas/:path*",
    "/configuracoes/:path*",
    "/equipe/:path*",
    "/acessos/:path*",
    "/assinatura/:path*",
  ],
};

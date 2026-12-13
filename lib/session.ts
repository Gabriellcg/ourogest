import { getIronSession, type SessionOptions } from "iron-session";
import { cookies } from "next/headers";
import { duracaoSessaoSegundos } from "./planos";

export interface CredencialSessao {
  id: number;
  loja_id: number;
  token: string;
}

export interface SessionData {
  user?: CredencialSessao;
}

export const sessionOptions: SessionOptions = {
  password: process.env.SESSION_SECRET as string,
  cookieName: "ourogest_session",
  ttl: duracaoSessaoSegundos,
  cookieOptions: {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: duracaoSessaoSegundos,
    path: "/",
  },
};

export async function getSession() {
  return getIronSession<SessionData>(await cookies(), sessionOptions);
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { idsTelas, rotaInicial, telasOperacionais, type Tela } from "@/lib/acesso";
import LogoutButton from "./LogoutButton";

const itemAcessos = { href: "/acessos", rotulo: "Acessos simultâneos" };
const itensDono = [
  { href: "/equipe", rotulo: "Equipe" },
  itemAcessos,
  { href: "/configuracoes", rotulo: "Configurações" },
];

interface SidebarProps {
  lojaNome: string;
  usuarioNome: string;
  papel: "dono" | "funcionario";
  telas: Tela[];
  somenteAcessos: boolean;
  diasRestantesTrial: number | null;
}

export default function Sidebar({ lojaNome, usuarioNome, papel, telas, diasRestantesTrial, somenteAcessos }: SidebarProps) {
  const pathname = usePathname();
  const itens = idsTelas.filter(tela => telas.includes(tela)).map(tela => telasOperacionais[tela]);
  const menu = somenteAcessos ? [itemAcessos] : papel === "dono" ? [...itens, ...itensDono] : itens;
  const atual = menu.filter(item => pathname === item.href || pathname.startsWith(`${item.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  return (
    <aside className="sidebar flex min-w-0 shrink-0 flex-col gap-4 border-b border-background/20 bg-foreground p-4 text-background md:min-h-screen md:w-64 md:border-b-0 md:border-r">
      <div>
        <Link href={somenteAcessos ? itemAcessos.href : rotaInicial({ telas })} className="font-serif text-2xl tracking-tight">
          Ouro<span className="text-ouro">Gest</span>
        </Link>
        <p className="mt-1 truncate text-sm text-background/75" title={lojaNome}>{lojaNome}</p>
      </div>

      {diasRestantesTrial !== null && (
        <p className="rounded-lg bg-ouro/10 px-3 py-2 text-xs font-medium text-ouro">
          Teste grátis: {diasRestantesTrial} {diasRestantesTrial === 1 ? "dia restante" : "dias restantes"}
        </p>
      )}

      {!!menu.length && (
        <nav aria-label="Menu principal" className="-m-1 flex gap-1 overflow-x-auto p-1 md:m-0 md:flex-col md:overflow-visible md:p-0">
          {menu.map(item => (
            <Link key={item.href} href={item.href} aria-current={atual === item.href ? "page" : undefined}
              className={`whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition ${
                atual === item.href ? "bg-ouro text-foreground" : "hover:bg-background/10"
              }`}>
              {item.rotulo}
            </Link>
          ))}
        </nav>
      )}

      <div className="mt-auto flex items-center justify-between gap-2 border-t border-background/20 pt-4">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{usuarioNome}</p>
          <p className="text-xs capitalize text-background/75">{papel}</p>
        </div>
        <LogoutButton />
      </div>
    </aside>
  );
}

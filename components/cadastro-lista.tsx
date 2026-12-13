import Link from "next/link";
import type { ReactNode } from "react";
import { cadastrosPorPagina } from "@/lib/cadastros";

export function BuscaCadastro({ href, busca, rotulo }: { href: string; busca: string; rotulo: string }) {
  return (
    <form className="tool-fields table-search" method="get" action={href}>
      <label>
        <span>{rotulo}</span>
        <input type="search" name="q" maxLength={150} defaultValue={busca} />
      </label>
      <button className="button button--secondary" type="submit">Buscar</button>
    </form>
  );
}

export function PaginacaoCadastro({ href, busca, pagina, total }: {
  href: string; busca: string; pagina: number; total: number;
}) {
  if (pagina === 1 && total <= cadastrosPorPagina) return null;
  const link = (p: number) => ({ pathname: href, query: { ...(busca && { q: busca }), pagina: p } });
  return (
    <nav className="pagination" aria-label="Páginas do cadastro">
      {pagina > 1 && <Link className="text-link" href={link(pagina - 1)}>Página anterior</Link>}
      <span>Página {pagina}</span>
      {total > cadastrosPorPagina && <Link className="text-link" href={link(pagina + 1)}>Próxima página</Link>}
    </nav>
  );
}

export function EditarCadastro({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <details>
      <summary className="text-link w-fit cursor-pointer">{rotulo}</summary>
      {children}
    </details>
  );
}

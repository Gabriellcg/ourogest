import type { RowDataPacket } from "mysql2/promise";
import { query, withTransaction } from "./db";

interface ClienteLembrete {
  cliente_id: number;
  nome: string;
  telefone: string | null;
}

export interface Cobranca extends ClienteLembrete {
  parcela_id: number;
  venda_id: number;
  data_venda: string;
  descricao: string;
  valor: number;
  vencimento: string;
  dias_atraso: number;
}

export interface Recompra extends ClienteLembrete {
  ultima_peca: string;
  data_entrega: string;
  dias_desde_entrega: number;
}

export const lembretesPorPagina = 20;

export function listarCobrancas(lojaId: number, pagina: number): Promise<Cobranca[]> {
  return query<(RowDataPacket & Cobranca)[]>(
    `SELECT l.cliente_id, l.nome, l.telefone, l.parcela_id, p.venda_id, CAST(v.data_venda AS CHAR) AS data_venda, l.descricao, l.valor,
            CAST(l.vencimento AS CHAR) AS vencimento, l.dias_atraso
       FROM lembretes_cobranca l
       JOIN parcelas p ON p.loja_id = l.loja_id AND p.id = l.parcela_id
       JOIN vendas v ON v.loja_id = p.loja_id AND v.id = p.venda_id
      WHERE l.loja_id = ?
      ORDER BY l.vencimento, l.parcela_id LIMIT ? OFFSET ?`,
    [lojaId, lembretesPorPagina + 1, (pagina - 1) * lembretesPorPagina],
  );
}

export function listarRecompras(lojaId: number, pagina: number): Promise<Recompra[]> {
  return query<(RowDataPacket & Recompra)[]>(
    `SELECT cliente_id, nome, telefone, ultima_peca, CAST(data_entrega AS CHAR) AS data_entrega,
            dias_desde_entrega
       FROM lembretes_recompra WHERE loja_id = ?
      ORDER BY data_entrega, cliente_id LIMIT ? OFFSET ?`,
    [lojaId, lembretesPorPagina + 1, (pagina - 1) * lembretesPorPagina],
  );
}

type AlteracaoContato = { acao: "telefone"; telefone: string | null } | { acao: "contato_recompra" };

export function alterarContato(lojaId: number, clienteId: number, dados: AlteracaoContato) {
  return withTransaction(async conn => {
    const [[cliente]] = await conn.execute<RowDataPacket[]>(
      "SELECT id FROM clientes WHERE loja_id = ? AND id = ? FOR UPDATE",
      [lojaId, clienteId],
    );
    if (!cliente) return false;

    if (dados.acao === "telefone") {
      await conn.execute("UPDATE clientes SET telefone = ? WHERE loja_id = ? AND id = ?", [
        dados.telefone, lojaId, clienteId,
      ]);
    } else {
      const [[pendente]] = await conn.execute<RowDataPacket[]>(
        "SELECT cliente_id FROM lembretes_recompra WHERE loja_id = ? AND cliente_id = ?",
        [lojaId, clienteId],
      );
      if (pendente) {
        await conn.execute("UPDATE clientes SET ultimo_contato = CURRENT_DATE WHERE loja_id = ? AND id = ?", [
          lojaId, clienteId,
        ]);
      }
    }
    return true;
  });
}

import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { temTela, type AcessoOperacional } from "./acesso";
import { dataDaLoja, secaoDaVenda, type IntervaloVendas } from "./periodo-vendas";
import { precoGramaQuilate } from "./calculo";
import { lerConfiguracoes } from "./configuracoes";
import { query, withTransaction } from "./db";
import type { EstadoPagamento, Etapa, FormaPagamento, Modalidade, NovaVenda } from "./venda";

interface ClienteRow extends RowDataPacket {
  id: number;
  nome: string;
  telefone: string | null;
}

interface VendaRow extends RowDataPacket {
  id: number;
  descricao: string;
  cliente: string;
  data_venda: string;
  valor: number;
  total_pago: number;
  saldo: number;
  etapa: Etapa;
  status_pagamento: EstadoPagamento;
}

interface VendaDetalheRow extends VendaRow {
  quilate: number;
  gramas: number;
  preco_grama: number | null;
  modalidade: Modalidade;
  gramas_final: number | null;
  ajuste_peso: number;
  ajuste_motivo: string | null;
}

interface ParcelaRow extends RowDataPacket {
  id: number;
  numero: number;
  tipo: "avista" | "entrada" | "parcela" | "restante";
  valor: number;
  vencimento: string | null;
  pago_em: string | null;
  valor_pago: number | null;
  forma: FormaPagamento | null;
  atrasada: 0 | 1;
}

interface HistoricoRow extends RowDataPacket {
  id: number;
  etapa: Etapa;
  em: Date;
  autor: string | null;
  motivo: string | null;
}

interface IndicadoresRow extends RowDataPacket {
  quantidade: number;
  vendido: number;
  recebido: number;
  em_aberto: number;
  atrasado: number;
}

export const vendasPorPagina = 25;

export async function listarClientesDaLoja(lojaId: number) {
  const rows = await query<ClienteRow[]>(
    "SELECT id, nome, telefone FROM clientes WHERE loja_id = ? ORDER BY nome, id",
    [lojaId],
  );
  return rows.map(({ id, nome, telefone }) => ({ id, nome, telefone }));
}

export async function listarVendas(
  lojaId: number,
  busca: string,
  pagina: number,
  { intervalo, excluirMes }: { intervalo?: IntervaloVendas; excluirMes?: IntervaloVendas },
) {
  const filtros = ["v.loja_id = ?", "(LOCATE(?, v.descricao) > 0 OR LOCATE(?, c.nome) > 0)"];
  const valores: (string | number)[] = [lojaId, busca, busca];
  if (intervalo) {
    filtros.push("v.data_venda BETWEEN ? AND ?");
    valores.push(intervalo.inicio, intervalo.fim);
  }
  if (excluirMes) {
    filtros.push("v.data_venda NOT BETWEEN ? AND ?");
    valores.push(excluirMes.inicio, excluirMes.fim);
  }

  const rows = await query<VendaRow[]>(
    `SELECT v.id, v.descricao, c.nome AS cliente, CAST(v.data_venda AS CHAR) AS data_venda,
            f.valor, f.total_pago, f.saldo, v.etapa, f.status_pagamento
       FROM vendas v
       JOIN clientes c ON c.loja_id = v.loja_id AND c.id = v.cliente_id
       JOIN vendas_financeiro f ON f.loja_id = v.loja_id AND f.venda_id = v.id
      WHERE ${filtros.join(" AND ")}
      ORDER BY v.data_venda DESC, v.id DESC LIMIT ? OFFSET ?`,
    [...valores, vendasPorPagina + 1, (pagina - 1) * vendasPorPagina],
  );

  return { vendas: rows.slice(0, vendasPorPagina), temProxima: rows.length > vendasPorPagina };
}

export async function lerVenda(lojaId: number, vendaId: number, acesso: AcessoOperacional) {
  const [venda] = await query<VendaDetalheRow[]>(
    `SELECT v.id, v.descricao, v.quilate, v.gramas, v.preco_grama, v.modalidade, v.etapa,
            v.gramas_final, v.ajuste_peso, v.ajuste_motivo,
            c.nome AS cliente, CAST(v.data_venda AS CHAR) AS data_venda,
            f.valor, f.total_pago, f.saldo, f.status_pagamento
       FROM vendas v
       JOIN clientes c ON c.loja_id = v.loja_id AND c.id = v.cliente_id
       JOIN vendas_financeiro f ON f.loja_id = v.loja_id AND f.venda_id = v.id
      WHERE v.loja_id = ? AND v.id = ?`,
    [lojaId, vendaId],
  );
  if (!venda || !temTela(acesso, secaoDaVenda(venda.data_venda))) return null;

  const parcelas = await query<ParcelaRow[]>(
    `SELECT id, numero, tipo, valor, CAST(vencimento AS CHAR) AS vencimento,
            CAST(pago_em AS CHAR) AS pago_em, valor_pago, forma,
            COALESCE(pago_em IS NULL AND vencimento < CURRENT_DATE, 0) AS atrasada
       FROM parcelas WHERE loja_id = ? AND venda_id = ? ORDER BY numero`,
    [lojaId, vendaId],
  );
  return { venda, parcelas };
}

export function lerHistoricoProducao(lojaId: number, vendaId: number) {
  return query<HistoricoRow[]>(
    `SELECT h.id, h.etapa, h.em, NULLIF(u.nome, '') AS autor, h.motivo
       FROM vendas_historico h
       JOIN vendas v ON v.id = h.venda_id AND v.loja_id = ?
       LEFT JOIN usuarios u ON u.id = h.por AND u.loja_id = v.loja_id
      WHERE h.venda_id = ? ORDER BY h.id DESC`,
    [lojaId, vendaId],
  );
}

export async function lerIndicadores(lojaId: number) {
  const [indicadores] = await query<IndicadoresRow[]>(
    `SELECT COUNT(*) AS quantidade, COALESCE(SUM(valor), 0) AS vendido,
            COALESCE(SUM(total_pago), 0) AS recebido, COALESCE(SUM(GREATEST(saldo, 0)), 0) AS em_aberto,
            (SELECT COALESCE(SUM(valor), 0) FROM parcelas
              WHERE loja_id = ? AND pago_em IS NULL AND vencimento < CURRENT_DATE) AS atrasado
       FROM vendas_financeiro WHERE loja_id = ?`,
    [lojaId, lojaId],
  );
  return indicadores;
}

export async function criarVenda(lojaId: number, usuarioId: number, dados: NovaVenda): Promise<number | null> {
  const { cotacao_ouro_24k } = await lerConfiguracoes(lojaId);
  const precoGrama = precoGramaQuilate(cotacao_ouro_24k, dados.quilate);

  return withTransaction(async conn => {
    let clienteId: number;
    if (dados.cliente.tipo === "existente") {
      const [[cliente]] = await conn.execute<ClienteRow[]>(
        "SELECT id FROM clientes WHERE loja_id = ? AND id = ? FOR UPDATE",
        [lojaId, dados.cliente.id],
      );
      if (!cliente) return null;
      clienteId = cliente.id;
    } else {
      const [cliente] = await conn.execute<ResultSetHeader>(
        "INSERT INTO clientes (loja_id, nome, telefone) VALUES (?, ?, ?)",
        [lojaId, dados.cliente.nome, dados.cliente.telefone || null],
      );
      clienteId = cliente.insertId;
    }

    const { pagamento } = dados;
    await conn.query("SET @ouro_usuario = ?", [usuarioId]);
    let venda: ResultSetHeader;
    try {
      [venda] = await conn.execute<ResultSetHeader>(
          `INSERT INTO vendas (loja_id, cliente_id, descricao, quilate, gramas, valor, modalidade, preco_grama, data_venda)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [lojaId, clienteId, dados.descricao, dados.quilate, dados.gramas, dados.valor, pagamento.modalidade, precoGrama, dataDaLoja()],
      );
    } finally {
      await conn.query("SET @ouro_usuario = NULL");
    }
    const vendaId = venda.insertId;

    await conn.execute("CALL gerar_parcelas(?, ?, ?, ?, ?, ?)", [
      lojaId, vendaId, pagamento.modalidade,
      pagamento.modalidade === "avista" ? null : pagamento.entrada,
      pagamento.modalidade === "parcelado" ? pagamento.numero : null,
      pagamento.modalidade === "parcelado" ? pagamento.primeiroVencimento ?? null : null,
    ]);
    if (pagamento.modalidade === "avista") {
      await conn.execute("UPDATE parcelas SET forma = ? WHERE loja_id = ? AND venda_id = ? AND numero = 1",
        [pagamento.forma, lojaId, vendaId]);
    }

    return vendaId;
  });
}

export async function registrarPagamento(
  lojaId: number, vendaId: number, parcelaId: number, forma: FormaPagamento, acesso: AcessoOperacional,
): Promise<"registrado" | "ja_registrado" | "conflito" | "nao_encontrado" | "sem_acesso"> {
  return withTransaction(async conn => {
    // Use a mesma ordem de bloqueio das alterações de produção: venda, depois parcela.
    const [[venda]] = await conn.execute<VendaRow[]>(
      "SELECT CAST(data_venda AS CHAR) AS data_venda FROM vendas WHERE loja_id = ? AND id = ? FOR UPDATE",
      [lojaId, vendaId],
    );
    if (!venda) return "nao_encontrado";
    if (!temTela(acesso, secaoDaVenda(venda.data_venda))) return "sem_acesso";

    const [[parcela]] = await conn.execute<ParcelaRow[]>(
      "SELECT pago_em, forma FROM parcelas WHERE loja_id = ? AND venda_id = ? AND id = ? FOR UPDATE",
      [lojaId, vendaId, parcelaId],
    );
    if (!parcela) return "nao_encontrado";
    if (parcela.pago_em) return parcela.forma === forma ? "ja_registrado" : "conflito";

    await conn.execute("CALL registrar_pagamento(?, ?, ?, NULL)", [lojaId, parcelaId, forma]);
    return "registrado";
  });
}

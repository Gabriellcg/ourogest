import type { PoolConnection, ProcedureCallPacket, RowDataPacket } from "mysql2/promise";
import { query, withTransaction } from "./db";
import {
  etapasDisponiveis, precisaPesar, valorMaximoVenda, voltaEtapa, voltaParaAntesDaConferencia,
  type Movimento, type PreviaPeso,
} from "./producao";
import type { Etapa, OrigemProduto } from "./venda";

interface PecaRow extends RowDataPacket {
  id: number;
  etapa: Etapa;
  gramas: number;
  gramas_final: number | null;
  preco_grama: number | null;
  valor: number;
  ajuste_peso: number;
  ajuste_decisao: string | null;
  origem_produto: OrigemProduto | null;
}

interface CartaoRow extends RowDataPacket {
  id: number;
  descricao: string;
  cliente: string;
  data_venda: string;
  etapa: Etapa;
  gramas_final: number | null;
  origem_produto: OrigemProduto | null;
  indice: number;
  total: number;
}

interface PreviaRow extends RowDataPacket {
  diferenca: number;
  sugestao: number;
  dentro_da_tolerancia: 0 | 1;
}

interface UltimaParcelaRow extends RowDataPacket {
  valor: number;
  paga: 0 | 1;
}

export class ErroProducao extends Error {
  constructor(message: string, readonly status: 400 | 404 | 409) {
    super(message);
  }
}

export const pecasPorColuna = 20;

export async function listarQuadro(lojaId: number, busca: string, pagina: number) {
  const inicio = (pagina - 1) * pecasPorColuna;
  const rows = await query<CartaoRow[]>(
    `SELECT id, descricao, cliente, data_venda, etapa, gramas_final, origem_produto, indice, total FROM (
       SELECT v.id, v.descricao, c.nome AS cliente, CAST(v.data_venda AS CHAR) AS data_venda, v.etapa, v.gramas_final,
              vp.origem AS origem_produto,
              ROW_NUMBER() OVER (PARTITION BY v.etapa ORDER BY v.id DESC) AS indice,
              COUNT(*) OVER (PARTITION BY v.etapa) AS total
         FROM vendas v
         JOIN clientes c ON c.loja_id = v.loja_id AND c.id = v.cliente_id
         LEFT JOIN vendas_produtos vp ON vp.loja_id = v.loja_id AND vp.venda_id = v.id
        WHERE v.loja_id = ? AND (LOCATE(?, v.descricao) > 0 OR LOCATE(?, c.nome) > 0)
     ) quadro WHERE indice > ? AND indice <= ?
     ORDER BY etapa, indice`,
    [lojaId, busca, busca, inicio, inicio + pecasPorColuna],
  );
  return { pecas: rows, temProxima: rows.some(row => row.total > inicio + pecasPorColuna) };
}

async function carregarPeca(conn: PoolConnection, lojaId: number, vendaId: number) {
  const [[peca]] = await conn.execute<PecaRow[]>(
    `SELECT v.id, v.etapa, v.gramas, v.gramas_final, v.preco_grama, v.valor, v.ajuste_peso, v.ajuste_decisao,
            vp.origem AS origem_produto
       FROM vendas v
       LEFT JOIN vendas_produtos vp ON vp.loja_id = v.loja_id AND vp.venda_id = v.id
      WHERE v.loja_id = ? AND v.id = ? FOR UPDATE`,
    [lojaId, vendaId],
  );
  if (!peca) throw new ErroProducao("Venda não encontrada.", 404);
  return peca;
}

async function ultimaParcela(conn: PoolConnection, lojaId: number, vendaId: number): Promise<UltimaParcelaRow | undefined> {
  const [[parcela]] = await conn.execute<UltimaParcelaRow[]>(
    `SELECT valor, pago_em IS NOT NULL AS paga
       FROM parcelas WHERE loja_id = ? AND venda_id = ? ORDER BY numero DESC LIMIT 1 FOR UPDATE`,
    [lojaId, vendaId],
  );
  return parcela;
}

async function calcularPrevia(conn: PoolConnection, lojaId: number, peca: PecaRow, gramas: number): Promise<PreviaPeso> {
  if (peca.gramas <= 0 || !peca.preco_grama) {
    return {
      diferenca: peca.gramas > 0 ? Math.round((gramas - peca.gramas) * 100) / 100 : null,
      dentroDaTolerancia: null,
      sugestao: 0,
      restricao: "A venda precisa de peso estimado e cotação por grama para sugerir um ajuste de valor.",
    };
  }

  const [[rows]] = await conn.execute<ProcedureCallPacket<PreviaRow[]>>(
    "CALL sugerir_ajuste_peso(?, ?, ?)", [lojaId, peca.id, gramas],
  );
  const resultado = rows[0];
  if (!resultado) {
    return {
      diferenca: Math.round((gramas - peca.gramas) * 100) / 100,
      dentroDaTolerancia: null,
      sugestao: 0,
      restricao: "Defina a tolerância de peso nas configurações da joalheria para usar a sugestão.",
    };
  }

  const { diferenca, sugestao, dentro_da_tolerancia } = resultado;
  const previa: PreviaPeso = { diferenca, sugestao, dentroDaTolerancia: dentro_da_tolerancia === 1 };
  if (!sugestao) return previa;

  const parcela = await ultimaParcela(conn, lojaId, peca.id);
  const centavos = (valor: number) => Math.round(valor * 100);
  const ajuste = centavos(sugestao);
  const limite = centavos(valorMaximoVenda);
  const saldo = parcela && centavos(parcela.valor);

  if (centavos(peca.valor) + ajuste > limite || (saldo !== undefined && saldo + ajuste > limite)) {
    return { ...previa, restricao: "A cobrança excede o limite de valor da venda ou da parcela." };
  }
  if (sugestao < 0 && (saldo === undefined || parcela?.paga || saldo + ajuste <= 0)) {
    return { ...previa, restricao: "O desconto precisa caber na última parcela em aberto e deixar saldo positivo." };
  }
  if (parcela?.paga) {
    const [[{ abertas }]] = await conn.execute<RowDataPacket[]>(
      "SELECT COUNT(*) AS abertas FROM parcelas WHERE loja_id = ? AND venda_id = ? AND pago_em IS NULL",
      [lojaId, peca.id],
    );
    if (abertas > 0) {
      return { ...previa, restricao: "A última parcela já foi paga. As parcelas anteriores serão preservadas." };
    }
  }

  return previa;
}

function validarEtapaAtual(peca: PecaRow, atual: Etapa) {
  if (peca.etapa !== atual) {
    throw new ErroProducao("A etapa foi alterada. Atualize a página para continuar.", 409);
  }
}

export async function simularPeso(lojaId: number, vendaId: number, atual: Etapa, gramas: number) {
  return withTransaction(async conn => {
    const peca = await carregarPeca(conn, lojaId, vendaId);
    validarEtapaAtual(peca, atual);
    const destino = atual === "acabamento" ? "pronta" : "entregue";
    if ((atual !== "acabamento" && atual !== "pronta") ||
        !precisaPesar(destino, peca.gramas_final, peca.origem_produto === "pronta_entrega")) {
      throw new ErroProducao("A conferência de peso está disponível ao concluir a peça ou confirmar a entrega.", 409);
    }
    return calcularPrevia(conn, lojaId, peca, gramas);
  });
}

export async function moverPeca(lojaId: number, vendaId: number, usuarioId: number, dados: Movimento) {
  return withTransaction(async conn => {
    const peca = await carregarPeca(conn, lojaId, vendaId);
    validarEtapaAtual(peca, dados.atual);
    if (!etapasDisponiveis(peca.etapa).includes(dados.destino)) {
      throw new ErroProducao("Selecione a próxima etapa ou uma etapa anterior.", 400);
    }
    const voltando = voltaEtapa(peca.etapa, dados.destino);
    if (voltando && !dados.motivo) {
      throw new ErroProducao("Informe o motivo da devolução.", 400);
    }

    const exigePeso = !voltando && precisaPesar(dados.destino, peca.gramas_final, peca.origem_produto === "pronta_entrega");
    if (exigePeso !== Boolean(dados.peso)) {
      throw new ErroProducao(exigePeso ? "Informe o peso final da peça." : "A etapa selecionada não recebe um novo peso final.", 400);
    }

    const limparPeso = voltando && voltaParaAntesDaConferencia(dados.destino) && peca.ajuste_decisao !== null;
    if (limparPeso && peca.ajuste_peso !== 0) {
      const parcela = await ultimaParcela(conn, lojaId, vendaId);
      if (!parcela || parcela.paga) {
        throw new ErroProducao("A parcela do ajuste já foi paga. A devolução para antes da conferência está bloqueada.", 409);
      }
    }

    if (dados.peso) {
      const { gramas, ajuste, motivo } = dados.peso;
      if (ajuste !== 0) {
        const previa = await calcularPrevia(conn, lojaId, peca, gramas);
        if (previa.restricao || previa.sugestao !== ajuste) {
          throw new ErroProducao(previa.restricao ?? "A sugestão de ajuste mudou. Calcule novamente para continuar.", 409);
        }
      }
      await conn.execute("CALL registrar_peso_final(?, ?, ?, ?, ?)", [
        lojaId, vendaId, gramas, ajuste, motivo || null,
      ]);
    }

    await conn.execute("CALL mover_etapa(?, ?, ?, ?, ?, ?)", [
      lojaId, vendaId, dados.destino, dados.motivo || null, Number(limparPeso), usuarioId,
    ]);
  });
}

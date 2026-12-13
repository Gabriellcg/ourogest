import type { RowDataPacket } from "mysql2/promise";
import { z } from "zod";
import { quilates, type Quilate } from "./calculo";
import { execute, query } from "./db";
import { idNumerico } from "./venda";

export const cadastrosPorPagina = 20;
export const quantidadeMaxima = 999_999;

export type ParametrosCadastro = Promise<{ q?: string | string[]; pagina?: string | string[] }>;
type ConsultaCadastro = { busca: string; pagina: number };

export async function lerConsultaCadastro(searchParams: ParametrosCadastro): Promise<ConsultaCadastro> {
  const { q, pagina } = await searchParams;
  const numero = typeof pagina === "string" ? idNumerico(pagina) : null;
  return {
    busca: typeof q === "string" ? q.trim().slice(0, 150) : "",
    pagina: numero && numero <= Math.floor(Number.MAX_SAFE_INTEGER / cadastrosPorPagina) ? numero : 1,
  };
}

export const clienteCadastroSchema = z.object({
  nome: z.string().trim().min(2, "Informe o nome do cliente.").max(150),
  telefone: z.string().trim().max(30, "Use até 30 caracteres no telefone.").transform(valor => valor || null),
  email: z.string().trim().max(190).pipe(z.union([
    z.email({ error: "Informe um e-mail válido." }),
    z.literal(""),
  ], { error: "Informe um e-mail válido." })).transform(valor => valor || null),
});

export const produtoCadastroSchema = z.object({
  nome: z.string().trim().min(2, "Informe o nome do produto.").max(150),
  codigo: z.string().trim().max(40, "Use até 40 caracteres no código.").transform(valor => valor || null),
  quilate: z.literal(quilates, { error: "Selecione um quilate válido." }),
  peso_gramas: z.number({ error: "Informe um peso válido." }).positive("Informe um peso maior que zero.")
    .max(999_999.99, "O peso excede o limite.").multipleOf(0.01, "Use até duas casas decimais no peso.").nullable(),
  preco: z.number({ error: "Informe um preço válido." }).positive("Informe um preço maior que zero.")
    .max(9_999_999_999.99, "O preço excede o limite.").multipleOf(0.01, "Use até duas casas decimais no preço."),
});

type DadosCliente = z.output<typeof clienteCadastroSchema>;
type DadosProduto = z.output<typeof produtoCadastroSchema>;

export type ClienteCadastro = DadosCliente & { id: number };
export type ProdutoCadastro = DadosProduto & { id: number; quilate: Quilate };
export type ProdutoParaVenda = ProdutoCadastro & { quantidade: number };
type ProdutoSemEstoque = Pick<ProdutoCadastro, "id" | "nome" | "codigo">;
type ItemProntaEntrega = Pick<ProdutoCadastro, "id" | "nome" | "codigo" | "preco"> & {
  quantidade: number;
  versao: number;
};

export function listarClientesCadastrados(lojaId: number, { busca, pagina }: ConsultaCadastro) {
  return query<(ClienteCadastro & RowDataPacket)[]>(
    `SELECT id, nome, telefone, email
       FROM clientes
      WHERE loja_id = ? AND (LOCATE(?, nome) > 0 OR LOCATE(?, telefone) > 0 OR LOCATE(?, email) > 0)
      ORDER BY nome, id LIMIT ? OFFSET ?`,
    [lojaId, busca, busca, busca, cadastrosPorPagina + 1, (pagina - 1) * cadastrosPorPagina],
  );
}

export async function gravarClienteCadastro(lojaId: number, id: number | null, dados: DadosCliente) {
  const valores = [dados.nome, dados.telefone, dados.email];
  const resultado = id === null
    ? await execute("INSERT INTO clientes (nome, telefone, email, loja_id) VALUES (?, ?, ?, ?)", [...valores, lojaId])
    : await execute("UPDATE clientes SET nome = ?, telefone = ?, email = ? WHERE loja_id = ? AND id = ?", [...valores, lojaId, id]);
  return resultado.affectedRows > 0;
}

export function listarProdutosCadastrados(lojaId: number, { busca, pagina }: ConsultaCadastro) {
  return query<(ProdutoCadastro & RowDataPacket)[]>(
    `SELECT id, nome, codigo, quilate, peso_gramas, preco
       FROM produtos
      WHERE loja_id = ? AND (LOCATE(?, nome) > 0 OR LOCATE(?, codigo) > 0)
      ORDER BY nome, id LIMIT ? OFFSET ?`,
    [lojaId, busca, busca, cadastrosPorPagina + 1, (pagina - 1) * cadastrosPorPagina],
  );
}

export async function gravarProdutoCadastro(lojaId: number, id: number | null, dados: DadosProduto) {
  const valores = [dados.nome, dados.codigo, dados.quilate, dados.peso_gramas, dados.preco];
  const resultado = id === null
    ? await execute(
        "INSERT INTO produtos (nome, codigo, quilate, peso_gramas, preco, loja_id) VALUES (?, ?, ?, ?, ?, ?)",
        [...valores, lojaId],
      )
    : await execute(
        "UPDATE produtos SET nome = ?, codigo = ?, quilate = ?, peso_gramas = ?, preco = ? WHERE loja_id = ? AND id = ?",
        [...valores, lojaId, id],
      );
  return resultado.affectedRows > 0;
}

export function listarProdutosSemEstoque(lojaId: number) {
  return query<(ProdutoSemEstoque & RowDataPacket)[]>(
    `SELECT p.id, p.nome, p.codigo
       FROM produtos p
       LEFT JOIN estoque_pronta_entrega e ON e.loja_id = p.loja_id AND e.produto_id = p.id
      WHERE p.loja_id = ? AND e.produto_id IS NULL
      ORDER BY p.nome, p.id`,
    [lojaId],
  );
}

export function listarProdutosParaVenda(lojaId: number) {
  return query<(ProdutoParaVenda & RowDataPacket)[]>(
    `SELECT p.id, p.nome, p.codigo, p.quilate, p.peso_gramas, p.preco, COALESCE(e.quantidade, 0) AS quantidade
       FROM produtos p
       LEFT JOIN estoque_pronta_entrega e ON e.loja_id = p.loja_id AND e.produto_id = p.id
      WHERE p.loja_id = ?
      ORDER BY p.nome, p.id`,
    [lojaId],
  );
}

export function listarItensProntaEntrega(lojaId: number, { busca, pagina }: ConsultaCadastro) {
  return query<(ItemProntaEntrega & RowDataPacket)[]>(
    `SELECT p.id, p.nome, p.codigo, p.preco, e.quantidade, e.versao
       FROM estoque_pronta_entrega e
       JOIN produtos p ON p.loja_id = e.loja_id AND p.id = e.produto_id
      WHERE e.loja_id = ? AND (LOCATE(?, p.nome) > 0 OR LOCATE(?, p.codigo) > 0)
      ORDER BY p.nome, p.id LIMIT ? OFFSET ?`,
    [lojaId, busca, busca, cadastrosPorPagina + 1, (pagina - 1) * cadastrosPorPagina],
  );
}

export async function incluirProntaEntrega(lojaId: number, produtoId: number, quantidade: number) {
  const resultado = await execute(
    `INSERT INTO estoque_pronta_entrega (loja_id, produto_id, quantidade)
     SELECT loja_id, id, ? FROM produtos WHERE loja_id = ? AND id = ?`,
    [quantidade, lojaId, produtoId],
  );
  return resultado.affectedRows > 0;
}

export async function atualizarProntaEntrega(lojaId: number, produtoId: number, versao: number, quantidade: number) {
  const resultado = await execute(
    `UPDATE estoque_pronta_entrega SET quantidade = ?, versao = versao + 1
      WHERE loja_id = ? AND produto_id = ? AND versao = ?`,
    [quantidade, lojaId, produtoId, versao],
  );
  return resultado.affectedRows > 0;
}

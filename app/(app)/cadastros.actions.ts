"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireTela } from "@/lib/auth";
import {
  atualizarProntaEntrega,
  clienteCadastroSchema,
  gravarClienteCadastro,
  gravarProdutoCadastro,
  incluirProntaEntrega,
  produtoCadastroSchema,
  quantidadeMaxima,
} from "@/lib/cadastros";
import { lerDecimal } from "@/lib/formatacao";
import { idNumerico } from "@/lib/venda";

export type ResultadoCadastro = { texto: string; erro: boolean };

function codigoErro(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
}

export async function salvarClienteCadastro(id: number | null, form: FormData): Promise<ResultadoCadastro> {
  const user = await requireTela("clientes");
  const dados = clienteCadastroSchema.safeParse({
    nome: form.get("nome"),
    telefone: form.get("telefone") ?? "",
    email: form.get("email") ?? "",
  });
  if (!dados.success) return { erro: true, texto: dados.error.issues[0].message };

  try {
    if (!await gravarClienteCadastro(user.loja_id, id, dados.data)) {
      return { erro: true, texto: "Cliente não encontrado." };
    }
  } catch (error) {
    console.error("Erro ao salvar cliente", codigoErro(error));
    return { erro: true, texto: "Não foi possível salvar o cliente." };
  }

  revalidatePath("/clientes");
  revalidatePath("/vendas/nova");
  return { erro: false, texto: id === null ? "Cliente cadastrado." : "Cliente atualizado." };
}

export async function salvarProdutoCadastro(id: number | null, form: FormData): Promise<ResultadoCadastro> {
  const user = await requireTela("produtos");
  const peso = form.get("peso_gramas") ?? "";
  const dados = produtoCadastroSchema.safeParse({
    nome: form.get("nome"),
    codigo: form.get("codigo") ?? "",
    quilate: Number(form.get("quilate")),
    peso_gramas: typeof peso === "string" && !peso.trim() ? null : lerDecimal(peso),
    preco: lerDecimal(form.get("preco")),
  });
  if (!dados.success) return { erro: true, texto: dados.error.issues[0].message };

  try {
    if (!await gravarProdutoCadastro(user.loja_id, id, dados.data)) {
      return { erro: true, texto: "Produto não encontrado." };
    }
  } catch (error) {
    if (codigoErro(error) === "ER_DUP_ENTRY") {
      return { erro: true, texto: "Já existe um produto com esse código." };
    }
    console.error("Erro ao salvar produto", codigoErro(error));
    return { erro: true, texto: "Não foi possível salvar o produto." };
  }

  revalidatePath("/produtos");
  revalidatePath("/pronta-entrega");
  return { erro: false, texto: id === null ? "Produto cadastrado." : "Produto atualizado." };
}

export async function salvarEstoqueCadastro(
  item: { id: number; versao: number } | null, form: FormData,
): Promise<ResultadoCadastro> {
  const user = await requireTela("pronta-entrega");
  const produtoId = item?.id ?? idNumerico(String(form.get("produto_id") ?? ""));
  if (!produtoId) return { erro: true, texto: "Selecione um produto." };
  const minimo = item ? 0 : 1;
  const quantidade = z.int().min(minimo).max(quantidadeMaxima).safeParse(lerDecimal(form.get("quantidade")));
  if (!quantidade.success) {
    return { erro: true, texto: "Informe uma quantidade inteira de " + minimo + " a 999.999." };
  }

  try {
    const registrado = item
      ? await atualizarProntaEntrega(user.loja_id, produtoId, item.versao, quantidade.data)
      : await incluirProntaEntrega(user.loja_id, produtoId, quantidade.data);
    if (!registrado) {
      return {
        erro: true,
        texto: item ? "O estoque foi alterado. Atualize a página antes de salvar." : "Produto não encontrado.",
      };
    }
  } catch (error) {
    if (codigoErro(error) === "ER_DUP_ENTRY") {
      return { erro: true, texto: "Este produto já está no estoque. Edite a quantidade na lista." };
    }
    console.error("Erro ao salvar estoque", codigoErro(error));
    return { erro: true, texto: "Não foi possível salvar o estoque." };
  }

  revalidatePath("/pronta-entrega");
  return { erro: false, texto: item ? "Quantidade atualizada." : "Produto incluído no estoque." };
}

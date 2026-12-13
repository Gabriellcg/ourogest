import type { Metadata } from "next";
import { CadastroForm } from "@/components/cadastro-form";
import { BuscaCadastro, EditarCadastro, PaginacaoCadastro } from "@/components/cadastro-lista";
import { requireTela } from "@/lib/auth";
import {
  cadastrosPorPagina, lerConsultaCadastro, listarProdutosCadastrados,
  type ParametrosCadastro, type ProdutoCadastro,
} from "@/lib/cadastros";
import { quilates } from "@/lib/calculo";
import { formatarReais } from "@/lib/formatacao";
import { salvarProdutoCadastro } from "../cadastros.actions";

export const metadata: Metadata = { title: "Produtos" };

const decimal = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });

function CamposProduto({ produto }: { produto?: ProdutoCadastro }) {
  return (
    <>
      <label>
        <span>Nome do produto</span>
        <input name="nome" minLength={2} maxLength={150} defaultValue={produto?.nome} required />
      </label>
      <label>
        <span>Código do produto</span>
        <input name="codigo" maxLength={40} defaultValue={produto?.codigo ?? ""} />
      </label>
      <label>
        <span>Quilate</span>
        <select name="quilate" defaultValue={produto?.quilate ?? 18}>
          {quilates.map(quilate => <option key={quilate} value={quilate}>{quilate}k</option>)}
        </select>
      </label>
      <label>
        <span>Peso (g)</span>
        <input name="peso_gramas" inputMode="decimal" maxLength={12}
          defaultValue={produto?.peso_gramas?.toFixed(2).replace(".", ",") ?? ""} />
      </label>
      <label>
        <span>Preço de venda (R$)</span>
        <input name="preco" inputMode="decimal" maxLength={15}
          defaultValue={produto?.preco.toFixed(2).replace(".", ",") ?? ""} required />
      </label>
    </>
  );
}

export default async function ProdutosPage({ searchParams }: { searchParams: ParametrosCadastro }) {
  const user = await requireTela("produtos");
  const consulta = await lerConsultaCadastro(searchParams);
  const produtos = await listarProdutosCadastrados(user.loja_id, consulta);

  return (
    <>
      <header className="workspace-heading"><h1>Produtos</h1></header>
      <CadastroForm titulo="Novo produto" botao="Cadastrar produto" salvar={salvarProdutoCadastro.bind(null, null)}>
        <CamposProduto />
      </CadastroForm>
      <section className="card sale-card" aria-labelledby="produtos-title">
        <h2 id="produtos-title">Produtos cadastrados</h2>
        <BuscaCadastro href="/produtos" busca={consulta.busca} rotulo="Buscar por nome ou código" />
        {produtos.length ? (
          <ul className="reminder-list">
            {produtos.slice(0, cadastrosPorPagina).map(produto => (
              <li key={produto.id}>
                <div className="reminder-row-heading">
                  <div>
                    <h3>{produto.nome}</h3>
                    <p>{[
                      produto.codigo,
                      produto.quilate + "k",
                      produto.peso_gramas === null ? null : decimal.format(produto.peso_gramas) + " g",
                    ].filter(Boolean).join(" · ")}</p>
                  </div>
                  <strong>{formatarReais(produto.preco)}</strong>
                </div>
                <EditarCadastro rotulo="Editar produto">
                  <CadastroForm botao="Salvar produto" salvar={salvarProdutoCadastro.bind(null, produto.id)}>
                    <CamposProduto produto={produto} />
                  </CadastroForm>
                </EditarCadastro>
              </li>
            ))}
          </ul>
        ) : <p>Nenhum produto encontrado.</p>}
        <PaginacaoCadastro href="/produtos" total={produtos.length} {...consulta} />
      </section>
    </>
  );
}

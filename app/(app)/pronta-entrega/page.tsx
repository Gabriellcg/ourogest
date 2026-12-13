import type { Metadata } from "next";
import Link from "next/link";
import { CadastroForm } from "@/components/cadastro-form";
import { BuscaCadastro, EditarCadastro, PaginacaoCadastro } from "@/components/cadastro-lista";
import { temTela } from "@/lib/acesso";
import { requireTela } from "@/lib/auth";
import {
  cadastrosPorPagina, lerConsultaCadastro, listarItensProntaEntrega, listarProdutosSemEstoque, quantidadeMaxima,
  type ParametrosCadastro,
} from "@/lib/cadastros";
import { formatarReais } from "@/lib/formatacao";
import { salvarEstoqueCadastro } from "../cadastros.actions";

export const metadata: Metadata = { title: "Pronta entrega" };

function CampoQuantidade({ quantidade }: { quantidade?: number }) {
  return (
    <label>
      <span>Quantidade disponível</span>
      <input name="quantidade" type="number" min={quantidade === undefined ? 1 : 0} max={quantidadeMaxima} step={1}
        defaultValue={quantidade ?? 1} required />
    </label>
  );
}

export default async function ProntaEntregaPage({ searchParams }: { searchParams: ParametrosCadastro }) {
  const user = await requireTela("pronta-entrega");
  const consulta = await lerConsultaCadastro(searchParams);
  const [itens, produtos] = await Promise.all([
    listarItensProntaEntrega(user.loja_id, consulta),
    listarProdutosSemEstoque(user.loja_id),
  ]);

  return (
    <>
      <header className="workspace-heading">
        <h1>Pronta entrega</h1>
        <p>Registre e atualize a quantidade disponível por produto.</p>
      </header>
      {produtos.length ? (
        <CadastroForm titulo="Adicionar ao estoque" botao="Adicionar produto" salvar={salvarEstoqueCadastro.bind(null, null)}>
          <label>
            <span>Produto</span>
            <select name="produto_id" defaultValue="" required>
              <option value="" disabled>Selecione um produto</option>
              {produtos.map(produto => (
                <option key={produto.id} value={produto.id}>
                  {produto.nome}{produto.codigo ? " · " + produto.codigo : ""}
                </option>
              ))}
            </select>
          </label>
          <CampoQuantidade />
        </CadastroForm>
      ) : (
        <section className="card tool-form settings-card">
          <p>Todos os produtos cadastrados já estão no estoque ou o catálogo está vazio.</p>
          {temTela(user, "produtos") && <Link href="/produtos" className="text-link w-fit">Abrir cadastro de produtos</Link>}
        </section>
      )}
      <section className="card sale-card" aria-labelledby="estoque-title">
        <h2 id="estoque-title">Estoque à pronta entrega</h2>
        <BuscaCadastro href="/pronta-entrega" busca={consulta.busca} rotulo="Buscar por nome ou código" />
        {itens.length ? (
          <ul className="reminder-list">
            {itens.slice(0, cadastrosPorPagina).map(item => (
              <li key={item.id}>
                <div className="reminder-row-heading">
                  <div>
                    <h3>{item.nome}</h3>
                    {item.codigo && <p>{item.codigo}</p>}
                  </div>
                  <strong>{formatarReais(item.preco)}</strong>
                </div>
                <span className={"payment-status w-fit" + (item.quantidade > 0 ? " payment-status--pago" : "")}>
                  {item.quantidade === 0 ? "Sem estoque" : item.quantidade + (item.quantidade === 1 ? " unidade" : " unidades")}
                </span>
                <EditarCadastro rotulo="Editar quantidade">
                  <CadastroForm botao="Salvar quantidade" salvar={salvarEstoqueCadastro.bind(null, { id: item.id, versao: item.versao })}>
                    <CampoQuantidade quantidade={item.quantidade} />
                  </CadastroForm>
                </EditarCadastro>
              </li>
            ))}
          </ul>
        ) : <p>Nenhum item encontrado no estoque.</p>}
        <PaginacaoCadastro href="/pronta-entrega" total={itens.length} {...consulta} />
      </section>
    </>
  );
}

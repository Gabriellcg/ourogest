"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useRef, useState } from "react";
import type { ProdutoParaVenda } from "@/lib/cadastros";
import { quilates, type Quilate } from "@/lib/calculo";
import { lerDecimal } from "@/lib/formatacao";
import { formasPagamento, maximoParcelas, modalidades, type Modalidade, type OrigemProduto, vendaSchema } from "@/lib/venda";

interface Cliente {
  id: number;
  nome: string;
  telefone: string | null;
}

export function SaleForm({ clientes, produtos, quilatePadrao, gramasPadrao, valorPadrao }: {
  clientes: Cliente[];
  produtos: ProdutoParaVenda[];
  quilatePadrao: Quilate;
  gramasPadrao: string;
  valorPadrao: string;
}) {
  const router = useRouter();
  const [cliente, setCliente] = useState("");
  const [origem, setOrigem] = useState<"avulsa" | OrigemProduto>("avulsa");
  const [produtoId, setProdutoId] = useState("");
  const [modalidade, setModalidade] = useState<Modalidade>("parcelado");
  const [pending, setPending] = useState(false);
  const [erro, setErro] = useState("");
  const enviando = useRef(false);
  const ultimaTentativa = useRef<{ corpo: string; requisicao: string } | null>(null);
  const prontaEntrega = origem === "pronta_entrega";
  const opcoes = prontaEntrega ? produtos.filter(item => item.quantidade > 0) : produtos;
  const produto = origem === "avulsa" ? undefined : opcoes.find(item => String(item.id) === produtoId);
  const podeRegistrar = origem === "avulsa" || Boolean(produto);

  async function salvar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (enviando.current) return;
    if (!podeRegistrar) {
      setErro("Selecione um produto.");
      return;
    }

    const form = new FormData(event.currentTarget);
    const campo = (nome: string) => String(form.get(nome) ?? "").trim();
    const decimal = (nome: string) => lerDecimal(form.get(nome));
    const pagamento = modalidade === "avista"
      ? { modalidade, forma: campo("forma") }
      : {
          modalidade,
          entrada: campo("entrada") ? decimal("entrada") : 0,
          numero: Number(campo("numero")),
          primeiroVencimento: campo("primeiroVencimento") || undefined,
        };
    const dados = vendaSchema.safeParse({
      cliente: cliente
        ? { tipo: "existente", id: Number(cliente) }
        : { tipo: "novo", nome: campo("nome"), telefone: campo("telefone") },
      produto: origem !== "avulsa" && produto ? { id: produto.id, origem } : undefined,
      descricao: campo("descricao"),
      quilate: prontaEntrega ? produto?.quilate : Number(campo("quilate")),
      gramas: campo("gramas") ? decimal("gramas") : 0,
      valor: decimal("valor"),
      pagamento,
    });
    if (!dados.success) {
      setErro(dados.error.issues[0]?.message ?? "Confira os dados da venda.");
      return;
    }

    enviando.current = true;
    setPending(true);
    setErro("");
    try {
      const corpo = JSON.stringify(dados.data);
      let payload = dados.data;
      if (dados.data.produto) {
        if (ultimaTentativa.current?.corpo !== corpo) {
          ultimaTentativa.current = { corpo, requisicao: crypto.randomUUID() };
        }
        payload = { ...dados.data, produto: { ...dados.data.produto, requisicao: ultimaTentativa.current.requisicao } };
      }
      const response = await fetch("/api/vendas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await response.json().catch(() => null);
      if (response.ok && typeof body?.id === "number") {
        router.replace(`/vendas/${body.id}`);
        router.refresh();
        return;
      }
      setErro(body?.error ?? "Não foi possível confirmar a venda. Confira a lista de vendas antes de tentar novamente.");
    } catch {
      setErro("A conexão caiu. Confira a lista de vendas antes de tentar registrar novamente.");
    }

    enviando.current = false;
    setPending(false);
  }

  return (
    <form className="card tool-form sale-card" method="post" onSubmit={salvar} onChange={() => setErro("")}>
      <fieldset className="sale-fields" disabled={pending}>
        <fieldset className="tool-fields">
          <legend>Cliente</legend>
          {clientes.length > 0 && (
            <label className="field-wide">
              <span>Cliente da venda</span>
              <select value={cliente} onChange={event => setCliente(event.target.value)}>
                <option value="">Cadastrar novo cliente</option>
                {clientes.map(({ id, nome, telefone }) => (
                  <option key={id} value={id}>{nome} · {telefone || `#${id}`}</option>
                ))}
              </select>
            </label>
          )}
          {!cliente && (
            <>
              <label>
                <span>Nome do cliente</span>
                <input name="nome" autoComplete="off" minLength={2} maxLength={150} required />
              </label>
              <label>
                <span>Telefone (opcional)</span>
                <input name="telefone" type="tel" autoComplete="off" maxLength={30} />
              </label>
            </>
          )}
        </fieldset>

        <fieldset className="tool-fields">
          <legend>Peça</legend>
          <label className="field-wide">
            <span>Tipo de peça</span>
            <select value={origem} onChange={event => {
              setOrigem(event.target.value as "avulsa" | OrigemProduto);
              setProdutoId("");
            }}>
              <option value="avulsa">Peça avulsa</option>
              <option value="fabricacao">Produto para fabricação</option>
              <option value="pronta_entrega">Produto à pronta entrega</option>
            </select>
          </label>

          {origem !== "avulsa" && (
            opcoes.length ? (
              <div className="field-wide grid gap-1">
                <label>
                  <span>Produto do catálogo</span>
                  <select value={produto?.id ?? ""} onChange={event => setProdutoId(event.target.value)}
                    aria-describedby={prontaEntrega ? "venda-pronta-ajuda" : undefined} required>
                    <option value="" disabled>Selecione um produto</option>
                    {opcoes.map(item => (
                      <option key={item.id} value={item.id}>
                        {item.nome}{item.codigo ? " · " + item.codigo : ""}{prontaEntrega ? " · " + item.quantidade + " em estoque" : ""}
                      </option>
                    ))}
                  </select>
                </label>
                {prontaEntrega && <p className="text-sm" id="venda-pronta-ajuda">A venda entra na etapa Pronta e baixa uma unidade do estoque.</p>}
              </div>
            ) : <p className="field-wide">{prontaEntrega ? "Nenhum produto disponível à pronta entrega." : "Nenhum produto cadastrado no catálogo."}</p>
          )}

          {podeRegistrar && (
            <div className="contents" key={origem + "-" + (produto?.id ?? "")}>
              <label className="field-wide">
                <span>Descrição</span>
                <input name="descricao" placeholder="Ex.: Aliança lisa em ouro" minLength={2} maxLength={200}
                  defaultValue={produto?.nome} readOnly={prontaEntrega} required />
              </label>
              <label>
                <span>Quilate</span>
                <select name="quilate" defaultValue={produto?.quilate ?? quilatePadrao} disabled={prontaEntrega}>
                  {quilates.map(quilate => <option key={quilate} value={quilate}>{quilate}k</option>)}
                </select>
              </label>
              <label>
                <span>{prontaEntrega ? "Peso cadastrado em g" : "Peso estimado em g (opcional)"}</span>
                <input name="gramas" inputMode="decimal" maxLength={18} readOnly={prontaEntrega}
                  defaultValue={produto ? produto.peso_gramas?.toFixed(2).replace(".", ",") ?? "" : gramasPadrao} />
              </label>
              <label>
                <span>Valor da venda (R$)</span>
                <input name="valor" inputMode="decimal" maxLength={18}
                  defaultValue={produto ? produto.preco.toFixed(2).replace(".", ",") : valorPadrao} required />
              </label>
            </div>
          )}
        </fieldset>

        <fieldset className="tool-fields">
          <legend>Pagamento</legend>
          <label>
            <span>Condição de pagamento</span>
            <select value={modalidade} onChange={event => setModalidade(event.target.value as Modalidade)}>
              {Object.entries(modalidades).map(([id, rotulo]) => <option key={id} value={id}>{rotulo}</option>)}
            </select>
          </label>
          {modalidade === "avista" ? (
            <label>
              <span>Forma de pagamento</span>
              <select name="forma" defaultValue="" required>
                <option value="" disabled>Selecione</option>
                {Object.entries(formasPagamento).map(([id, rotulo]) => <option key={id} value={id}>{rotulo}</option>)}
              </select>
              <small>O valor será registrado como recebido.</small>
            </label>
          ) : (
            <label>
              <span>{modalidade === "parcelado" ? "Entrada em R$ (opcional)" : "Entrada (R$)"}</span>
              <input name="entrada" inputMode="decimal" maxLength={18} required={modalidade === "entrada_restante"} />
              <small>Registre o recebimento da entrada no detalhe da venda.</small>
            </label>
          )}
          {modalidade === "parcelado" && (
            <>
              <label>
                <span>Quantidade de parcelas mensais</span>
                <input name="numero" type="number" min={1} max={maximoParcelas} defaultValue={2} required />
              </label>
              <label>
                <span>Primeiro vencimento (opcional)</span>
                <input name="primeiroVencimento" type="date" />
                <small>Se ficar em branco, o primeiro vencimento será em 30 dias.</small>
              </label>
            </>
          )}
        </fieldset>
      </fieldset>
      {erro && <p className="form-error" role="alert">{erro}</p>}
      <button className="button tool-submit" type="submit" disabled={pending || !podeRegistrar}>
        {pending ? "Registrando…" : "Registrar venda"}
      </button>
    </form>
  );
}

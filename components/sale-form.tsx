"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useRef, useState } from "react";
import { quilates, type Quilate } from "@/lib/calculo";
import { lerDecimal } from "@/lib/formatacao";
import { formasPagamento, maximoParcelas, modalidades, type Modalidade, vendaSchema } from "@/lib/venda";

interface Cliente {
  id: number;
  nome: string;
  telefone: string | null;
}

export function SaleForm({ clientes, quilatePadrao, gramasPadrao, valorPadrao }: {
  clientes: Cliente[];
  quilatePadrao: Quilate;
  gramasPadrao: string;
  valorPadrao: string;
}) {
  const router = useRouter();
  const [cliente, setCliente] = useState("");
  const [modalidade, setModalidade] = useState<Modalidade>("parcelado");
  const [pending, setPending] = useState(false);
  const [erro, setErro] = useState("");
  const enviando = useRef(false);

  async function salvar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (enviando.current) return;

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
      descricao: campo("descricao"),
      quilate: Number(campo("quilate")),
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
      const response = await fetch("/api/vendas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(dados.data),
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
            <span>Descrição</span>
            <input name="descricao" placeholder="Ex.: Aliança lisa em ouro" minLength={2} maxLength={200} required />
          </label>
          <label>
            <span>Quilate</span>
            <select name="quilate" defaultValue={quilatePadrao}>
              {quilates.map(quilate => <option key={quilate} value={quilate}>{quilate}k</option>)}
            </select>
          </label>
          <label>
            <span>Peso estimado em g (opcional)</span>
            <input name="gramas" inputMode="decimal" maxLength={18} defaultValue={gramasPadrao} />
          </label>
          <label>
            <span>Valor da venda (R$)</span>
            <input name="valor" inputMode="decimal" maxLength={18} defaultValue={valorPadrao} required />
          </label>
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
      <button className="button tool-submit" type="submit" disabled={pending}>
        {pending ? "Registrando…" : "Registrar venda"}
      </button>
    </form>
  );
}

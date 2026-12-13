import type { Metadata } from "next";
import { CadastroForm } from "@/components/cadastro-form";
import { BuscaCadastro, EditarCadastro, PaginacaoCadastro } from "@/components/cadastro-lista";
import { requireTela } from "@/lib/auth";
import {
  cadastrosPorPagina, lerConsultaCadastro, listarClientesCadastrados,
  type ClienteCadastro, type ParametrosCadastro,
} from "@/lib/cadastros";
import { salvarClienteCadastro } from "../cadastros.actions";

export const metadata: Metadata = { title: "Clientes" };

function CamposCliente({ cliente }: { cliente?: ClienteCadastro }) {
  return (
    <>
      <label>
        <span>Nome do cliente</span>
        <input name="nome" autoComplete="name" minLength={2} maxLength={150} defaultValue={cliente?.nome} required />
      </label>
      <label>
        <span>Telefone</span>
        <input name="telefone" type="tel" autoComplete="tel" maxLength={30} defaultValue={cliente?.telefone ?? ""} />
      </label>
      <label>
        <span>E-mail</span>
        <input name="email" type="email" autoComplete="email" maxLength={190} defaultValue={cliente?.email ?? ""} />
      </label>
    </>
  );
}

export default async function ClientesPage({ searchParams }: { searchParams: ParametrosCadastro }) {
  const user = await requireTela("clientes");
  const consulta = await lerConsultaCadastro(searchParams);
  const clientes = await listarClientesCadastrados(user.loja_id, consulta);

  return (
    <>
      <header className="workspace-heading"><h1>Clientes</h1></header>
      <CadastroForm titulo="Novo cliente" botao="Cadastrar cliente" salvar={salvarClienteCadastro.bind(null, null)}>
        <CamposCliente />
      </CadastroForm>
      <section className="card sale-card" aria-labelledby="clientes-title">
        <h2 id="clientes-title">Clientes cadastrados</h2>
        <BuscaCadastro href="/clientes" busca={consulta.busca} rotulo="Buscar por nome, telefone ou e-mail" />
        {clientes.length ? (
          <ul className="reminder-list">
            {clientes.slice(0, cadastrosPorPagina).map(cliente => (
              <li key={cliente.id}>
                <div>
                  <h3>{cliente.nome}</h3>
                  {cliente.telefone && <p>{cliente.telefone}</p>}
                  {cliente.email && <p>{cliente.email}</p>}
                </div>
                <EditarCadastro rotulo="Editar cliente">
                  <CadastroForm botao="Salvar cliente" salvar={salvarClienteCadastro.bind(null, cliente.id)}>
                    <CamposCliente cliente={cliente} />
                  </CadastroForm>
                </EditarCadastro>
              </li>
            ))}
          </ul>
        ) : <p>Nenhum cliente encontrado.</p>}
        <PaginacaoCadastro href="/clientes" total={clientes.length} {...consulta} />
      </section>
    </>
  );
}

# 💎 OuroGest — Sistema Web de Gestão e Vendas para Joalherias

O OuroGest é um sistema web para joalherias que vendem peças sob medida e à pronta entrega. Cada loja gerencia clientes, catálogo, estoque, produção, pagamentos e acessos da equipe. O sistema calcula o peso estimado das peças por medida e quilate e reúne lembretes de cobrança e recompra via WhatsApp.

**Versão da documentação** 1.4 (13/12/2026)

---

## Ambiente local

Se você ainda não tem um `.env.local`, copie `.env.example` para esse nome, defina a senha do banco e gere um valor para `SESSION_SECRET` com `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. Para um volume existente, use as credenciais já cadastradas no banco.

```powershell
docker compose --env-file .env.local up -d
npm.cmd ci
npm.cmd run dev
```

Abra [http://localhost:3000](http://localhost:3000). O MariaDB aplica `db/schema.sql` e cria o usuário da aplicação na inicialização de um volume novo. Acompanhe a inicialização com `docker compose --env-file .env.local logs -f mariadb`.

Se o volume já existe e o banco `ourogest` está vazio, abra o cliente com `docker compose --env-file .env.local exec mariadb mariadb -uroot -p ourogest` e rode `SOURCE /docker-entrypoint-initdb.d/001-schema.sql;` no prompt do MariaDB. Use a senha de root da primeira inicialização. Se o banco já tem tabelas, preserve o volume e aplique somente as migrações necessárias.

Se login ou cadastro informar que o banco está indisponível, confira o estado do MariaDB com `docker compose --env-file .env.local ps`. Verifique também o host, a porta, o nome do banco e as credenciais no `.env.local`.

Use `npm.cmd test` para rodar os testes, `npm.cmd run lint` para verificar o código e `npm.cmd run build` para gerar a versão de produção.

---

## 🚀 Stack e Tecnologias

- **Front-end e Rotas:** Next.js (App Router) com TypeScript
- **Estilização** — Tailwind CSS e CSS da interface com dourado (`#D09B1D`), preto (`#000000`) e cinza claro (`#F7F7F7`)
- **Banco de Dados:** MariaDB (suporte a Stored Procedures, Triggers, Views e colunas calculadas)
- **Acesso ao Banco:** `mysql2/promise` (Pool de conexões, suporte a `CALL` e transações)
- **Autenticação e Sessão:** `bcryptjs` (hash de senhas) e `iron-session` (cookie HTTP-Only criptografado)
- **Validação:** Zod (no cliente e no servidor)
- **Infraestrutura:** Docker / Docker Compose

O login, o cadastro e a tela de assinatura compartilham a identidade visual com fundo preto e a foto de ouro em `public/ourogest-barras.webp`. No painel, formulários, filtros e cartões usam um layout mais compacto com adaptação para celular.

---

## 💳 Modelo de Uso SaaS: Teste Grátis (Trial) e Assinatura

O **OuroGest** opera no modelo Multi-loja (SaaS), garantindo isolamento total onde cada conta enxerga apenas os dados da própria joalheria (`loja_id`):

1. **Cadastro com Teste Grátis (7 dias):** Ao criar uma conta em `/cadastro`, a joalheria nasce automaticamente com `status_assinatura = 'trial'` e prazo `trial_expira_em` definido para **7 dias** a partir do cadastro.
2. **Acesso liberado** — Lojas ativas ou em teste dentro do prazo usam o painel. Cada funcionário acessa as telas liberadas pelo dono.
3. **Bloqueio automático por vencimento:** o painel consulta o estado atual da assinatura no banco. Se o teste terminou ou o status é `'vencida'` ou `'bloqueada'`, redireciona o usuário para `/assinatura`.
4. **Preservação de Dados:** Nenhum dado da joalheria é apagado quando o teste grátis vence.

O cadastro cria a loja, o dono e a sessão. Login e cadastro informam erros de validação e indisponibilidade do banco. O menu lateral mostra as telas disponíveis e oferece a opção de sair. O painel exibe os dados da conta e, durante o teste, a data de término.

### Planos e acessos simultâneos

O teste grátis dura **7 dias** e inclui **3 acessos simultâneos**. Os planos ativos têm **1, 3 ou 5 vagas** por loja. Lojas ativas já cadastradas começam com 3 vagas até que o plano seja configurado.

Cada conta em uso, incluindo a do dono, ocupa uma vaga. Abas do mesmo navegador compartilham a sessão. Um novo login da mesma conta transfere a sessão. Sair ou ficar 20 minutos sem atividade libera a vaga, e uma sessão dura no máximo 2 horas a partir do login.

Em **Acessos simultâneos** (`/acessos`), o dono vê a ocupação, os usuários conectados e a última atividade. Pode encerrar outra sessão. Com o limite atingido, o dono entra na área de gestão e usa **Entrar no painel** assim que liberar uma vaga.

O operador da cobrança pode ativar ou trocar um plano após confirmar o pagamento. Execute `npm.cmd run db:ativar-plano -- dono@exemplo.com 3` a partir do projeto. O comando aceita 1, 3 ou 5, preserva as vagas ativas ao aumentar a capacidade e pede que as vagas em excesso sejam liberadas ao reduzir.

---

## 🗄️ Modelo de Dados (MariaDB)

O banco de dados `ourogest` utiliza chaves compostas com `loja_id` para impedir o cruzamento de registros entre lojas diferentes:

### Tabelas (`db/schema.sql`)
1. **`lojas`**: Cadastro da joalheria, `status_assinatura` (`'trial'`, `'ativa'`, `'vencida'`, `'bloqueada'`) e `trial_expira_em`.
2. **`usuarios`** armazena e-mail único, hash da senha, vínculo com a loja, papel, estado ativo e permissões individuais em `telas_acesso`.
3. **`configuracoes`**: Cotação do ouro 24k, mão de obra padrão, dias para recompra e tolerância de peso.
4. **`clientes`** armazena nome, telefone, e-mail e data do último contato (`ultimo_contato`).
5. **`vendas`**: Peça, quilate, gramas estimadas, valor, etapa da produção, modalidade de pagamento, preço do grama no dia, peso final, ajuste de peso e valor final (coluna calculada).
6. **`parcelas`**: Pagamentos combinados (tipo, valor, vencimento, data/valor pagos e forma de pagamento).
7. **`vendas_historico`**: Auditoria de cada mudança de etapa da produção (quem alterou, quando e motivo).
8. **`produtos`** guarda o catálogo de cada loja com nome, código opcional, quilate, peso e preço.
9. **`estoque_pronta_entrega`** vincula produtos da própria loja à quantidade disponível. A versão do registro evita sobrescrever alterações feitas por outro operador.
10. **`sessoes_acesso`** registra a sessão por conta, a ocupação da vaga, a última atividade e a validade. A loja guarda o limite contratado em `plano_acessos`.
11. **`vendas_produtos`** vincula a venda ao produto da própria loja, registra a origem da peça e identifica tentativas repetidas de registro.

### Stored Procedures (`CALL`) e Views
- **Procedures:** `gerar_parcelas`, `registrar_pagamento`, `sugerir_ajuste_peso`, `registrar_peso_final`, `mover_etapa` e `desfazer_peso_final`.
- **Views** — `vendas_financeiro` (total pago, saldo e status), `lembretes_recompra`, `lembretes_cobranca` e `lojas_acesso` (estado do acesso conforme a assinatura).

---

## Calculadora de peças

A calculadora estima peso e preço para aliança reta, chapa retangular e fio redondo. Use medidas em milímetros. A densidade sugerida usa um modelo de volumes aditivos, com partes iguais em massa de prata e cobre na fração sem ouro. Se souber a densidade da liga usada, informe-a no campo da calculadora. [Referências de densidade do NIST para ouro](https://physics.nist.gov/cgi-bin/Star/compos.pl?matno=079&mode=text) · [Prata e cobre](https://srd.nist.gov/jpcrdreprint/1.555614.pdf#page=13)

O preço estimado soma a mão de obra e o valor do metal. O valor do metal usa o peso estimado e a cotação 24k proporcional ao quilate. Em Configurações, o dono pode editar a cotação do ouro 24k, a mão de obra padrão, o prazo de recompra e a tolerância de peso. Funcionários podem usar a calculadora com a tela liberada.

---

## Vendas e pagamentos

Abra Vendas para cadastrar uma peça, escolher um cliente ou registrar um novo. A calculadora pode preencher o quilate, o peso estimado e o valor da nova venda. Ao salvar, o sistema registra a cotação por grama do quilate selecionado para usar no ajuste de peso da peça.

Em **Nova venda**, escolha o tipo de peça.

- **Peça avulsa** mantém o preenchimento manual e aceita os dados da calculadora.
- **Produto para fabricação** preenche descrição, quilate, peso e preço com os dados do catálogo. Você pode ajustar esses campos antes de registrar. A venda começa em **Pedido** e segue o fluxo de produção.
- **Produto à pronta entrega** mostra os itens com estoque disponível. Você pode confirmar ou ajustar o preço da venda. O registro baixa uma unidade do estoque e coloca a peça em **Pronta**. A confirmação da entrega pode ser feita pelo quadro.

A venda à pronta entrega e a baixa ficam na mesma transação. Se dois atendentes tentarem vender a última unidade, somente um registro é confirmado.

Uma venda à vista é registrada como recebida. As demais modalidades são entrada com restante na entrega e parcelamento de até 60 parcelas com entrada opcional. Se o primeiro vencimento do parcelamento ficar em branco, ele será em 30 dias. O restante na entrega fica sem data até a confirmação da entrega.

No detalhe da venda, registre o recebimento integral de cada parcela e a forma de pagamento. A tela mostra o valor, o total recebido, o saldo e o estado das parcelas. Os indicadores do painel somam as vendas, os recebimentos, os valores em aberto e os atrasos de toda a joalheria.

---

## Clientes, produtos e pronta entrega

- Em **Clientes**, cadastre e edite nome, telefone e e-mail. A busca aceita os três campos. Os clientes já criados em vendas aparecem na lista, e os novos registros ficam disponíveis em **Nova venda**.
- Em **Produtos**, cadastre nome, quilate e preço. Código e peso são opcionais. Cada código pode ser usado uma vez por loja. A lista permite buscar e editar os produtos por nome ou código.
- Em **Pronta entrega**, selecione um produto do catálogo, informe a quantidade inicial e ajuste o saldo conforme entradas e saídas. As vendas à pronta entrega descontam automaticamente uma unidade. O produto continua listado quando a quantidade chega a zero.

O dono tem acesso aos três cadastros. Para liberar uma dessas telas a um funcionário, marque a opção correspondente em **Equipe**.

---

## Produção e conferência de peso

Em Produção, acompanhe e busque pedidos por cliente ou peça nas etapas Pedido, Produção, Acabamento, Pronta e Entregue. Cada cartão permite avançar uma etapa ou devolver a peça para uma etapa anterior com o motivo. Com acesso a Produção, o detalhe da venda mostra o histórico com a data, a autoria e o motivo das mudanças.

Ao concluir uma peça, informe o peso medido na balança. A sugestão usa a diferença entre os pesos, a cotação gravada na venda e a tolerância da loja. Você pode manter o valor combinado ou aplicar a cobrança ou o desconto sugerido. Devolver a peça para antes da conferência desfaz o ajuste compatível com as parcelas em aberto e pede o peso novamente. A entrega define o vencimento dos valores que estavam combinados para a entrega.

---

## Lembretes e equipe

Em Lembretes, veja as parcelas vencidas e os clientes que já atingiram o prazo de recompra configurado. O botão de WhatsApp abre a conversa com um texto para revisão. O recebimento é registrado na venda, enquanto o contato para recompra é confirmado na própria lista. [Funcionamento do clique para conversa no WhatsApp](https://faq.whatsapp.com/5913398998672934/?locale=pt_BR)

Em Equipe, o dono cadastra funcionários, ativa ou desativa contas e adiciona ou remove telas individualmente. As permissões se aplicam à navegação, aos links diretos e às ações, inclusive em sessões abertas. O acesso padrão inclui Painel, Calculadora, Vendas do mês, Histórico de vendas, Produção e Lembretes. O dono pode acrescentar Clientes, Produtos e Pronta entrega conforme a função. Com todas as telas removidas, o funcionário vê Minha conta. Equipe e Configurações ficam com o dono.

---

## Vendas do mês e histórico

**Vendas do mês** (`/vendas`) mostra as vendas do mês vigente no fuso de São Paulo e oferece o cadastro de novas vendas.

**Histórico de vendas** (`/vendas/historico`) abre com **Outros meses** selecionado. Para ampliar ou restringir a consulta, escolha um período e clique em **Aplicar filtros**.

- **Este mês** e **Mês passado** usam os meses do calendário de São Paulo.
- **Últimos 30 dias** e **Últimos 90 dias** incluem hoje no total de dias.
- **Todo o período** consulta todas as datas disponíveis para a conta.
- **Período personalizado** inclui as datas inicial e final. Para consultar um único dia, informe a mesma data nos dois campos.

Combine o período com a busca por cliente ou peça. A paginação e o link de volta no detalhe da venda preservam os filtros. **Limpar filtros** volta para **Outros meses** com a busca vazia. Consultar vendas do mês vigente pelo Histórico exige acesso a **Vendas do mês**. Os filtros usam a data de registro da venda.

## Atualização de volumes existentes

Antes de iniciar esta versão com um volume MariaDB já existente, aplique as migrações com uma conta que tenha permissão para criar e alterar tabelas. Defina as variáveis de ambiente `DB_MIGRATION_USER` e `DB_MIGRATION_PASSWORD` para essa execução e rode `npm.cmd run db:migrar`. O comando usa o host e o nome do banco do `.env.local`.

O comando aplica os arquivos abaixo em ordem e pode ser executado novamente. Volumes novos recebem as mesmas estruturas pelo esquema de inicialização.

1. [001 — Permissões e períodos](db/migrations/001-telas-e-periodos.sql) adiciona permissões por tela e o índice de vendas por data.
2. [002 — Cadastros e pronta entrega](db/migrations/002-cadastros-e-pronta-entrega.sql) inclui o e-mail de clientes e cria o catálogo e o estoque.
3. [003 — Planos e sessões](db/migrations/003-planos-e-sessoes.sql) cria o registro de sessões e o limite de vagas por loja. Após atualizar a aplicação, as sessões da versão anterior precisam de um novo login.
4. [004 — Produtos nas vendas](db/migrations/004-produtos-nas-vendas.sql) cria o vínculo do produto com a venda e registra a origem da peça.

---

## 📋 Plano de Desenvolvimento (Roadmap)

- [x] **Fase 1 — Base:**
  - [x] Projeto Next.js, variáveis de ambiente (`.env.local`) e container MariaDB no Docker
  - [x] Camada de conexão e transações SQL (`lib/db.ts`)
  - [x] Hash de senhas e controle de sessão criptografada (`lib/auth.ts`)
  - [x] Verificação da sessão nas rotas protegidas (`proxy.ts`)
  - [x] Alinhamento do banco (`db/schema.sql`) e sessão com o modelo de Trial de 7 dias
  - [x] Login, cadastro com teste grátis, painel da conta e tela de assinatura
  - [x] Menu lateral
  - [x] Validação ponta a ponta com o script `scripts/validar-fase1.sh`
- [x] **Fase 2 — Calculadora:** `lib/calculo.ts` com testes, tela `/calculadora` e `/configuracoes`
- [x] **Fase 3 — Vendas e Pagamentos:** Nova venda, `gerar_parcelas`, lista, detalhe, `registrar_pagamento` e indicadores
- [x] **Fase 4 — Produção:** Quadro Kanban (`/producao`), `mover_etapa`, devolução com motivo, peso final e ajuste
- [x] **Fase 5 — Lembretes e Equipe** — Recompra, cobrança, WhatsApp, gestão de funcionários e permissões por tela
- [x] **Histórico de vendas** — Listagem mensal, consulta por período e busca paginada
- [x] **Cadastros** — Clientes, produtos e estoque à pronta entrega, com acesso por tela
- [x] **Planos** — Vagas por loja e gestão de acessos simultâneos pelo dono
- [x] **Catálogo em vendas** — Escolha de produto para fabricação ou pronta entrega e baixa de estoque
- [ ] **Fase 6 — Acabamento:** Responsividade mobile, estados de carregamento/erro e validações com Zod
- [ ] **Fase 7 — Publicação:** Deploy via Docker Compose + Caddy (HTTPS) e rotina de backup

# 💎 OuroGest — Sistema Web de Gestão e Vendas para Joalherias

Sistema web Multi-loja (SaaS) para venda de ouro sob medida: cálculo de gramas pela medida geométrica e quilate, registro de vendas com controle de parcelamento, acompanhamento de etapas de produção e entregas, ajuste de peso final na balança e lembretes de recompra e cobrança via WhatsApp.

**Versão da Documentação:** 1.2 (23/10/2026)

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

---

## 🚀 Stack e Tecnologias

- **Front-end e Rotas:** Next.js (App Router) com TypeScript
- **Estilização:** Tailwind CSS e CSS da interface com paleta em dourado, grafite e marfim
- **Banco de Dados:** MariaDB (suporte a Stored Procedures, Triggers, Views e colunas calculadas)
- **Acesso ao Banco:** `mysql2/promise` (Pool de conexões, suporte a `CALL` e transações)
- **Autenticação e Sessão:** `bcryptjs` (hash de senhas) e `iron-session` (cookie HTTP-Only criptografado)
- **Validação:** Zod (no cliente e no servidor)
- **Infraestrutura:** Docker / Docker Compose

---

## 💳 Modelo de Uso SaaS: Teste Grátis (Trial) e Assinatura

O **OuroGest** opera no modelo Multi-loja (SaaS), garantindo isolamento total onde cada conta enxerga apenas os dados da própria joalheria (`loja_id`):

1. **Cadastro com Teste Grátis (7 dias):** Ao criar uma conta em `/cadastro`, a joalheria nasce automaticamente com `status_assinatura = 'trial'` e prazo `trial_expira_em` definido para **7 dias** a partir do cadastro.
2. **Acesso Liberado:** Lojas com `status_assinatura = 'ativa'` ou em `'trial'` dentro do prazo de 7 dias acessam todas as telas operacionais normalmente.
3. **Bloqueio automático por vencimento:** o painel consulta o estado atual da assinatura no banco. Se o teste terminou ou o status é `'vencida'` ou `'bloqueada'`, redireciona o usuário para `/assinatura`.
4. **Preservação de Dados:** Nenhum dado da joalheria é apagado quando o teste grátis vence.

---

## 🗄️ Modelo de Dados (MariaDB)

O banco de dados `ourogest` utiliza chaves compostas com `loja_id` para impedir o cruzamento de registros entre lojas diferentes:

### Tabelas (`db/schema.sql`)
1. **`lojas`**: Cadastro da joalheria, `status_assinatura` (`'trial'`, `'ativa'`, `'vencida'`, `'bloqueada'`) e `trial_expira_em`.
2. **`usuarios`**: Login com e-mail único, hash da senha, vínculo com a loja e papel (`'dono'` ou `'funcionario'`).
3. **`configuracoes`**: Cotação do ouro 24k, mão de obra padrão, dias para recompra e tolerância de peso.
4. **`clientes`**: Nome, telefone e data do último contato (`ultimo_contato`).
5. **`vendas`**: Peça, quilate, gramas estimadas, valor, etapa da produção, modalidade de pagamento, preço do grama no dia, peso final, ajuste de peso e valor final (coluna calculada).
6. **`parcelas`**: Pagamentos combinados (tipo, valor, vencimento, data/valor pagos e forma de pagamento).
7. **`vendas_historico`**: Auditoria de cada mudança de etapa da produção (quem alterou, quando e motivo).

### Stored Procedures (`CALL`) e Views
- **Procedures:** `gerar_parcelas`, `registrar_pagamento`, `sugerir_ajuste_peso`, `registrar_peso_final`, `mover_etapa` e `desfazer_peso_final`.
- **Views:** `vendas_financeiro` (total pago, saldo e status), `lembretes_recompra` e `lembretes_cobranca`.

---

## Calculadora de peças

A calculadora estima peso e preço para aliança reta, chapa retangular e fio redondo. Use medidas em milímetros. A densidade sugerida usa um modelo de volumes aditivos, com partes iguais em massa de prata e cobre na fração sem ouro. Se souber a densidade da liga usada, informe-a no campo da calculadora. [Referências de densidade do NIST para ouro](https://physics.nist.gov/cgi-bin/Star/compos.pl?matno=079&mode=text) · [Prata e cobre](https://srd.nist.gov/jpcrdreprint/1.555614.pdf#page=13)

O preço estimado soma a mão de obra e o valor do metal. O valor do metal usa o peso estimado e a cotação 24k proporcional ao quilate. O dono pode editar os valores padrão em Configurações. Funcionários podem calcular peças.

Execute `npm.cmd test` para rodar os testes de cálculo.

---

## Vendas e pagamentos

Abra Vendas para cadastrar uma peça, escolher um cliente ou registrar um novo. A calculadora pode preencher o quilate, o peso estimado e o valor da nova venda. Ao salvar, o sistema registra a cotação por grama do quilate selecionado para usar no ajuste de peso da peça.

Uma venda à vista é registrada como recebida. Nas outras modalidades, o recebimento integral de cada parcela é registrado no detalhe da venda. O restante na entrega fica sem data até a confirmação da entrega. O painel soma as vendas, os recebimentos, os saldos em aberto e as parcelas atrasadas da joalheria.

---

## Produção e conferência de peso

Em Produção, acompanhe os pedidos pelas etapas Pedido, Produção, Acabamento, Pronta e Entregue. Cada cartão permite avançar uma etapa ou devolver a peça para uma etapa anterior com o motivo. O detalhe da venda mostra o histórico com a data, a autoria e o motivo das mudanças.

Ao concluir uma peça, informe o peso medido na balança. A sugestão usa a diferença entre os pesos, a cotação gravada na venda e a tolerância da loja. Você pode manter o valor combinado ou aplicar a cobrança ou o desconto sugerido. Devolver a peça para antes da conferência desfaz o ajuste compatível com as parcelas em aberto e pede o peso novamente. A entrega define o vencimento dos valores que estavam combinados para a entrega.

---

## Lembretes e equipe

Em Lembretes, veja as parcelas vencidas e os clientes que já atingiram o prazo de recompra configurado. O botão de WhatsApp abre a conversa com um texto para revisão. O recebimento é registrado na venda, enquanto o contato para recompra é confirmado na própria lista. [Funcionamento do clique para conversa no WhatsApp](https://faq.whatsapp.com/5913398998672934/?locale=pt_BR)

Em Equipe, o dono cadastra funcionários, ativa ou desativa contas e adiciona ou remove telas individualmente. As opções incluem Painel, Calculadora, Vendas do mês, Histórico de vendas, Produção e Lembretes. As permissões valem também para acesso direto e ações da API. Funcionários existentes começam com as telas operacionais liberadas. Equipe e Configurações ficam com o dono.

---

## Vendas do mês e histórico

Vendas do mês mostra os registros com data de venda no mês vigente em São Paulo. O Histórico de vendas mantém os registros dos demais meses, com a mesma busca e a consulta aos detalhes. Ao mudar o mês, as vendas anteriores passam automaticamente para o histórico. O dono pode conceder Vendas do mês e Histórico de vendas separadamente a cada funcionário.

## Atualização de volumes existentes

Antes de iniciar esta versão com um volume MariaDB já existente, aplique a migração com uma conta que tenha permissão para alterar tabelas. Defina as variáveis de ambiente `DB_MIGRATION_USER` e `DB_MIGRATION_PASSWORD` para essa execução e rode `npm.cmd run db:migrar`. O comando usa o host e o nome do banco do `.env.local`.

A migração pode ser reaplicada. Ela acrescenta as permissões individuais e um índice de vendas por data. Volumes novos recebem essas estruturas pelo esquema de inicialização.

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
- [x] **Fase 5 — Lembretes e Papéis:** Recompra, cobrança, links de WhatsApp e restrições por papel (`dono` vs `funcionario`)
- [ ] **Fase 6 — Acabamento:** Responsividade mobile, estados de carregamento/erro e validações com Zod
- [ ] **Fase 7 — Publicação:** Deploy via Docker Compose + Caddy (HTTPS) e rotina de backup
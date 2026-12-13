ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS telas_acesso JSON NULL;
ALTER TABLE vendas ADD INDEX IF NOT EXISTS ix_vendas_loja_data (loja_id, data_venda, id);

CREATE TABLE IF NOT EXISTS vendas_produtos (
  loja_id BIGINT UNSIGNED NOT NULL,
  venda_id BIGINT UNSIGNED NOT NULL,
  produto_id BIGINT UNSIGNED NOT NULL,
  origem ENUM('fabricacao','pronta_entrega') NOT NULL,
  requisicao_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
  PRIMARY KEY (loja_id, venda_id),
  UNIQUE KEY uk_venda_produto_requisicao (loja_id, requisicao_id),
  KEY ix_venda_produto (loja_id, produto_id),
  CONSTRAINT fk_venda_produto_venda FOREIGN KEY (loja_id, venda_id) REFERENCES vendas (loja_id, id) ON DELETE CASCADE,
  CONSTRAINT fk_venda_produto_produto FOREIGN KEY (loja_id, produto_id) REFERENCES produtos (loja_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

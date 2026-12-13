ALTER TABLE clientes ADD COLUMN IF NOT EXISTS email VARCHAR(190) NULL AFTER telefone;

CREATE TABLE IF NOT EXISTS produtos (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  loja_id BIGINT UNSIGNED NOT NULL,
  nome VARCHAR(150) NOT NULL,
  codigo VARCHAR(40) NULL,
  quilate TINYINT UNSIGNED NOT NULL,
  peso_gramas DECIMAL(8,2) NULL,
  preco DECIMAL(12,2) NOT NULL,
  UNIQUE KEY uk_produtos_loja_id (loja_id, id),
  UNIQUE KEY uk_produtos_loja_codigo (loja_id, codigo),
  KEY ix_produtos_loja_nome (loja_id, nome, id),
  CONSTRAINT ck_produtos_quilate CHECK (quilate IN (10,14,18,22,24)),
  CONSTRAINT ck_produtos_peso CHECK (peso_gramas IS NULL OR peso_gramas > 0),
  CONSTRAINT ck_produtos_preco CHECK (preco > 0),
  CONSTRAINT fk_produtos_loja FOREIGN KEY (loja_id) REFERENCES lojas (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS estoque_pronta_entrega (
  loja_id BIGINT UNSIGNED NOT NULL,
  produto_id BIGINT UNSIGNED NOT NULL,
  quantidade INT UNSIGNED NOT NULL,
  versao INT UNSIGNED NOT NULL DEFAULT 1,
  PRIMARY KEY (loja_id, produto_id),
  CONSTRAINT ck_pronta_entrega_quantidade CHECK (quantidade <= 999999),
  CONSTRAINT fk_pronta_entrega_produto FOREIGN KEY (loja_id, produto_id)
    REFERENCES produtos (loja_id, id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE lojas ADD COLUMN IF NOT EXISTS plano_acessos TINYINT UNSIGNED NOT NULL DEFAULT 3 CHECK (plano_acessos IN (1, 3, 5));
ALTER TABLE usuarios ADD UNIQUE INDEX IF NOT EXISTS uk_usuarios_loja_id (loja_id, id);

CREATE TABLE IF NOT EXISTS sessoes_acesso (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  loja_id BIGINT UNSIGNED NOT NULL,
  usuario_id BIGINT UNSIGNED NOT NULL,
  token_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  usa_vaga TINYINT(1) NOT NULL,
  visto_em DATETIME(6) NOT NULL,
  expira_em DATETIME(6) NOT NULL,
  UNIQUE KEY uk_sessoes_usuario (loja_id, usuario_id),
  KEY ix_sessoes_ativas (loja_id, usa_vaga, visto_em),
  CONSTRAINT fk_sessoes_usuario FOREIGN KEY (loja_id, usuario_id)
    REFERENCES usuarios (loja_id, id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

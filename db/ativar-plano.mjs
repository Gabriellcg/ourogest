import mysql from "mysql2/promise";

const [email, plano, ...outros] = process.argv.slice(2);
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !["1", "3", "5"].includes(plano) || outros.length) {
  console.error("Uso: npm run db:ativar-plano -- email-do-dono 1|3|5");
  process.exit(1);
}

let conn;
try {
  conn = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    connectTimeout: 5000,
  });
  const [[dono]] = await conn.execute(
    "SELECT loja_id FROM usuarios WHERE email = ? AND papel = 'dono' AND ativo = 1", [email.toLowerCase()],
  );
  if (!dono) throw new Error("Dono da loja não encontrado.");

  await conn.beginTransaction();
  try {
    const [[loja]] = await conn.execute(
      `SELECT a.acesso_liberado, a.status_assinatura
         FROM lojas l JOIN lojas_acesso a ON a.loja_id = l.id WHERE l.id = ? FOR UPDATE`, [dono.loja_id],
    );
    if (!loja || loja.status_assinatura === "bloqueada") throw new Error("A loja está bloqueada. Revise antes de ativar o plano.");
    if (loja.acesso_liberado) {
      const [[{ ocupadas }]] = await conn.execute(
        `SELECT COUNT(*) AS ocupadas FROM sessoes_acesso s
           JOIN usuarios u ON u.loja_id = s.loja_id AND u.id = s.usuario_id
          WHERE s.loja_id = ? AND u.ativo = 1 AND s.usa_vaga = 1 AND s.expira_em > UTC_TIMESTAMP(6)
            AND s.visto_em > TIMESTAMPADD(MINUTE, -20, UTC_TIMESTAMP(6))`, [dono.loja_id],
      );
      if (ocupadas > Number(plano)) throw new Error("Libere as vagas em excesso antes de ativar esse plano.");
    } else {
      await conn.execute("DELETE FROM sessoes_acesso WHERE loja_id = ?", [dono.loja_id]);
    }
    await conn.execute("UPDATE lojas SET plano_acessos = ?, status_assinatura = 'ativa' WHERE id = ?", [Number(plano), dono.loja_id]);
    await conn.commit();
    console.log("Plano ativo para a loja", dono.loja_id, "com", plano, plano === "1" ? "vaga." : "vagas.");
  } catch (error) {
    await conn.rollback();
    throw error;
  }
} catch (error) {
  console.error(error.code ?? error.message);
  process.exitCode = 1;
} finally {
  await conn?.end();
}

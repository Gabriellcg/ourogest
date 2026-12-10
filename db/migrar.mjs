import { readFile } from "node:fs/promises";
import mysql from "mysql2/promise";

const script = new URL("./migrations/001-telas-e-periodos.sql", import.meta.url);
let connection;
try {
  connection = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_MIGRATION_USER || process.env.DB_USER,
    password: process.env.DB_MIGRATION_PASSWORD ?? process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    multipleStatements: true,
    connectTimeout: 5000,
  });
  await connection.query(await readFile(script, "utf8"));
  console.log("Migração de permissões e histórico aplicada.");
} catch (error) {
  console.error("Erro ao aplicar a migração", error.code ?? error.message);
  process.exitCode = 1;
} finally {
  await connection?.end();
}

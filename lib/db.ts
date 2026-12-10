import mysql, { type ExecuteValues, type Pool, type PoolConnection, type QueryResult, type RowDataPacket, type ResultSetHeader } from "mysql2/promise"; // iMPORTANDO O PACOTE DO MYSQL

//AVISA O TS QUE PODEMOS GUARDAR O POOL NA MEMÓRIA LOCAL DO NODE
declare global {
    var mysqlPool: Pool | undefined;
}
// SE TIVER UM POOL NA MEMÓRIA, USA ELE SE NÃO (||) CRIA UM NOVO
const pool: Pool = global.mysqlPool || mysql.createPool({
    host: process.env.DB_HOST, // PROCESS.ENV = ARQUIVO ENV QUE POSSUI AS "INFORMAÕES" DO BD
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    timezone: 'Z',
    decimalNumbers: true, // DECIMAL PARA RETORNO DOS VALORES GUARDADOS, COMO VALORES E GRAMAS DA JOIA
});

//SE NÃO ESTIVER EM PRODUÇÃO, SALVA A MEMÓRIA NO POOL GLOBAL
if (process.env.NODE_ENV !== "production") {
    global.mysqlPool = pool;
}

export async function query<T extends QueryResult = RowDataPacket[]>(
    sql: string,
    params: ExecuteValues[] = [],
): Promise<T> {
    const [rows] = await pool.execute<T>(sql, params);
    return rows;
}

export async function execute(
    sql: string,
    params: ExecuteValues[] = [],
): Promise<ResultSetHeader>{
    const [result] = await pool.execute<ResultSetHeader>(sql, params);
    return result;
}

export async function withTransaction<T>(
    callback: (connection: PoolConnection) => Promise<T>
):  Promise<T>{
    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();
        const result = await callback(connection);
        await connection.commit();
        return result;
    } catch (error) {
        await connection.rollback();
        throw error; // Repassa o erro de banco para o usuário final.
    } finally{
        connection.release();
    }
}

const errosDeConexao = new Set([
    "ECONNREFUSED", "ECONNRESET", "ETIMEDOUT", "ENOTFOUND", "EAI_AGAIN",
    "EHOSTUNREACH", "ENETUNREACH", "PROTOCOL_CONNECTION_LOST",
    "ER_CON_COUNT_ERROR", "ER_ACCESS_DENIED_ERROR", "ER_DBACCESS_DENIED_ERROR",
]);

export const mensagemBancoIndisponivel = "O banco de dados do OuroGest está indisponível. Tente novamente em instantes.";

export function bancoIndisponivel(error: unknown): boolean {
    return typeof error === "object" && error !== null && "code" in error &&
        typeof error.code === "string" && errosDeConexao.has(error.code);
}

export default pool; // DISPONIBILIZA PARA OUTROS ARQUIVOS UTILIZAREM
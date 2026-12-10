import type { RowDataPacket } from "mysql2/promise";
import { z } from "zod";
import { execute, query } from "./db";

function decimal(campo: string, maximo: number) {
  return z.number({ error: `Informe ${campo}.` })
    .nonnegative(`Informe ${campo} com valor igual ou superior a zero.`)
    .max(maximo, `O valor informado para ${campo} é muito alto.`)
    .multipleOf(0.01, `Use até duas casas decimais para ${campo}.`);
}

export const configuracoesSchema = z.object({
  cotacao_ouro_24k: decimal("a cotação do ouro 24k", 99_999_999.99),
  mao_de_obra_padrao: decimal("a mão de obra padrão", 99_999_999.99),
  dias_recompra: z.number({ error: "Informe os dias para recompra." })
    .int("Informe um número inteiro de dias para recompra.")
    .min(0, "Informe zero ou mais dias para recompra.")
    .max(2_147_483_647, "O número de dias para recompra é muito alto."),
  tolerancia_gramas: decimal("a tolerância de peso", 999.99),
});

export type Configuracoes = z.infer<typeof configuracoesSchema>;

interface ConfiguracoesRow extends RowDataPacket, Configuracoes {}

export async function lerConfiguracoes(lojaId: number): Promise<Configuracoes> {
  const [row] = await query<ConfiguracoesRow[]>(
    `SELECT cotacao_ouro_24k, mao_de_obra_padrao, dias_recompra, tolerancia_gramas
       FROM configuracoes WHERE loja_id = ?`,
    [lojaId],
  );

  return row ?? {
    cotacao_ouro_24k: 650,
    mao_de_obra_padrao: 150,
    dias_recompra: 30,
    tolerancia_gramas: 0.1,
  };
}

export async function gravarConfiguracoes(lojaId: number, dados: Configuracoes): Promise<void> {
  await execute(
    `INSERT INTO configuracoes
       (loja_id, cotacao_ouro_24k, mao_de_obra_padrao, dias_recompra, tolerancia_gramas)
     VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       cotacao_ouro_24k = VALUES(cotacao_ouro_24k),
       mao_de_obra_padrao = VALUES(mao_de_obra_padrao),
       dias_recompra = VALUES(dias_recompra),
       tolerancia_gramas = VALUES(tolerancia_gramas)`,
    [lojaId, dados.cotacao_ouro_24k, dados.mao_de_obra_padrao, dados.dias_recompra, dados.tolerancia_gramas],
  );
}

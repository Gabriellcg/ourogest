export const planosAcessos = [1, 3, 5] as const;
export type PlanoAcessos = (typeof planosAcessos)[number];
export const vagasTrial = 3;
export const inatividadeMinutos = 20;
export const duracaoSessaoSegundos = 2 * 60 * 60;

export function limiteAcessos(status: string, plano: PlanoAcessos): PlanoAcessos {
  return status === "trial" ? vagasTrial : plano;
}

export function mensagemLimite(ocupadas: number, limite: number) {
  return `${ocupadas} de ${limite} ${limite === 1 ? "acesso em uso" : "acessos em uso"}. Tente novamente quando uma vaga for liberada.`;
}

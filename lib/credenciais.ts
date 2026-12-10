import { z } from "zod";

export const credenciaisCadastro = z.object({
  nome: z.string().trim().min(4, "O nome deve ter pelo menos 4 caracteres.").max(150),
  email: z.string().trim().max(190).email("Informe um e-mail válido."),
  senha: z.string().min(8, "A senha deve ter pelo menos 8 caracteres.").refine(
    senha => new TextEncoder().encode(senha).length <= 72,
    "A senha deve ocupar no máximo 72 bytes.",
  ),
});

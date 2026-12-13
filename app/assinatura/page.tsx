import { redirect } from "next/navigation";
import { rotaInicial } from "@/lib/acesso";
import AuthShell from "@/app/components/AuthShell";
import LogoutButton from "@/app/components/LogoutButton";
import styles from "@/app/components/auth.module.css";
import { getCurrentUser } from "@/lib/auth";
import { planosAcessos } from "@/lib/planos";

export default async function AssinaturaPage() {
    const user = await getCurrentUser();
    if (!user) redirect("/login");
    if (user.assinatura_liberada) {
        if (user.acesso_liberado) redirect(rotaInicial(user));
        redirect(user.papel === "dono" ? "/acessos" : "/login");
    }

    const bloqueada = user?.status_assinatura === "bloqueada";
    const titulo = bloqueada ? "Acesso bloqueado" : "Seu acesso precisa ser ativado";
    const mensagem =
        user?.status_assinatura === "trial"
            ? "O seu teste grátis de 7 dias terminou."
            : bloqueada
              ? "O acesso da sua joalheria está bloqueado."
              : "A assinatura da sua joalheria venceu.";

    // Número do suporte (somente dígitos, com DDI e DDD), definido no .env.local
    const suporte = process.env.NEXT_PUBLIC_SUPORTE_WHATSAPP;

    return (
        <AuthShell titulo={titulo} subtitulo={user ? `Joalheria: ${user.loja_nome}` : undefined}>
            <p>{mensagem}</p>
            <p className={"mt-2 " + styles.muted}>
                Os seus dados continuam guardados. Assim que a assinatura for ativada, o acesso às
                telas volta ao normal.
            </p>
            {!bloqueada && (
                <ul aria-label="Planos de acesso" className="mt-4 grid gap-1 text-sm">
                    {planosAcessos.map(vagas => (
                        <li key={vagas}>{vagas} {vagas === 1 ? "acesso simultâneo" : "acessos simultâneos"}</li>
                    ))}
                </ul>
            )}

            <div className="mt-6 flex flex-col gap-3">
                {suporte && (
                    <a
                        href={`https://wa.me/${suporte}?text=${encodeURIComponent(
                            "Olá! Quero ativar a assinatura do OuroGest."
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={styles.primary}
                    >
                        Falar com o suporte
                    </a>
                )}
                <LogoutButton className={styles.secondary} />
            </div>
        </AuthShell>
    );
}

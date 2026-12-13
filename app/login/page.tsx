import Link from "next/link";
import { redirecionarUsuarioLogado } from "@/lib/auth";
import AuthShell from "@/app/components/AuthShell";
import styles from "@/app/components/auth.module.css";
import LoginForm from "./LoginForm";

export default async function LoginPage({ searchParams }: {
    searchParams: Promise<{ motivo?: string | string[] }>;
}) {
    await redirecionarUsuarioLogado();
    const { motivo } = await searchParams;
    return (
        <AuthShell titulo="Entrar" subtitulo="Acesse a gestão da sua joalheria.">
            {motivo === "sessao" && <p className="mb-4 text-sm">Sua sessão terminou. Entre novamente.</p>}
            <LoginForm />
            <p className={styles.switchAccount}>
                Ainda não tem conta?{" "}
                <Link href="/cadastro" className={styles.link}>
                    Teste grátis por 7 dias
                </Link>
            </p>
        </AuthShell>
    );
}

import Link from "next/link";
import { redirecionarUsuarioLogado } from "@/lib/auth";
import AuthShell from "@/app/components/AuthShell";
import styles from "@/app/components/auth.module.css";
import CadastroForm from "./CadastroForm";

export default async function CadastroPage() {
    await redirecionarUsuarioLogado();
    return (
        <AuthShell
            titulo="Criar conta"
            subtitulo="7 dias grátis com 3 acessos simultâneos. Sem cartão de crédito."
        >
            <CadastroForm />
            <p className={styles.switchAccount}>
                Já tem conta?{" "}
                <Link href="/login" className={styles.link}>
                    Entrar
                </Link>
            </p>
        </AuthShell>
    );
}

import Image from "next/image";
import type { ReactNode } from "react";
import styles from "./auth.module.css";

interface AuthShellProps {
    titulo: string;
    subtitulo?: string;
    children: ReactNode;
}

// Moldura visual das telas de login, cadastro e assinatura
export default function AuthShell({ titulo, subtitulo, children }: AuthShellProps) {
    return (
        <main className={styles.screen}>
            <div className={styles.photo}>
                <Image
                    src="/ourogest-barras.webp"
                    alt=""
                    fill
                    sizes="(max-width: 52rem) 100vw, max(55vw, 178vh)"
                    loading="eager"
                    className={styles.photoImage}
                />
            </div>
            <div className={styles.entry}>
                <div className={styles.content}>
                    <p className={styles.brand}>Ouro<span>Gest</span></p>
                    <section className={styles.card} aria-labelledby="auth-title">
                        <h1 id="auth-title" className={styles.title}>{titulo}</h1>
                        {subtitulo && <p className={styles.subtitle}>{subtitulo}</p>}
                        <div className="mt-6">{children}</div>
                    </section>
                </div>
            </div>
        </main>
    );
}

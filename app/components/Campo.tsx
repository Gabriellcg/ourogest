import type { InputHTMLAttributes } from "react";
import styles from "./auth.module.css";

interface CampoProps extends InputHTMLAttributes<HTMLInputElement> {
    rotulo: string;
}

// Campo de formulário com rótulo, no padrão visual do sistema
export default function Campo({ rotulo, id, ...props }: CampoProps) {
    return (
        <div>
            <label htmlFor={id} className={styles.fieldLabel}>
                {rotulo}
            </label>
            <input
                id={id}
                {...props}
                className={styles.fieldInput}
            />
        </div>
    );
}

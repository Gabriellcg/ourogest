import type { ReactNode } from "react";
import { WorkspaceShell } from "@/app/components/WorkspaceShell";
import { requireOperationalUser } from "@/lib/auth";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await requireOperationalUser();

  return <WorkspaceShell user={user}>{children}</WorkspaceShell>;
}

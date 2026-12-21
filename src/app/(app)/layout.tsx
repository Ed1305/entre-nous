import { RequireCouple } from "@/components/layout/guards";
import { AppShell } from "@/components/layout/app-shell";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireCouple>
      <AppShell>{children}</AppShell>
    </RequireCouple>
  );
}

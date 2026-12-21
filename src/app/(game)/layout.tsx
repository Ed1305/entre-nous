import { RequireCouple } from "@/components/layout/guards";
import { DemoBanner } from "@/components/layout/demo-banner";

export default function GameLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireCouple>
      <DemoBanner />
      {children}
    </RequireCouple>
  );
}

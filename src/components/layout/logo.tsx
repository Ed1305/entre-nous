import { cn } from "@/lib/cn";

export function Logo({ className, compact, light }: { className?: string; compact?: boolean; light?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", light ? "text-[#FAF8F4]" : "text-primary", className)}>
      <svg viewBox="0 0 32 32" className="h-7 w-7 shrink-0" aria-hidden>
        <circle cx="12.5" cy="16" r="8.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <circle cx="19.5" cy="16" r="8.5" fill="none" stroke="var(--gold)" strokeWidth="1.6" />
      </svg>
      {compact ? <span className="sr-only">ENTRE NOUS</span> : <span className="font-serif text-[19px] font-medium tracking-[0.22em]">ENTRE NOUS</span>}
    </span>
  );
}

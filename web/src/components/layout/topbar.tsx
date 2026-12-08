import { Suspense } from "react";
import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";
import { Bell } from "lucide-react";
import { ApresentarButton } from "@/components/layout/sidebar-state";
import { getAvisosCount } from "@/lib/avisos";
import { FaixaAvisos } from "@/components/avisos/faixa-avisos";

// Numero de avisos no sino (NDFs a vencer/vencidas + NETs a zerar). Carrega
// em paralelo (Suspense) para nao atrasar a pagina.
async function ContadorAvisos() {
  const n = await getAvisosCount();
  if (!n) return null;
  return (
    <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white">
      {n}
    </span>
  );
}

export function Topbar({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) {
  return (
    <header className="sticky top-14 z-30 border-b border-border/70 bg-background/70 backdrop-blur-xl print:hidden ocultar-em-apresentacao">
      <div className="flex items-center justify-between gap-4 px-6 py-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
          {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-3">
          <ApresentarButton />
          <Link
            href="/avisos"
            title="Avisos"
            aria-label="Avisos"
            className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card/60 transition-colors hover:border-primary/40 hover:bg-accent-soft"
          >
            <Bell size={16} />
            <Suspense fallback={null}>
              <ContadorAvisos />
            </Suspense>
          </Link>
          <ThemeToggle />
        </div>
      </div>
      <Suspense fallback={null}>
        <FaixaAvisos />
      </Suspense>
    </header>
  );
}

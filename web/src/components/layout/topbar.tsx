import { Suspense } from "react";
import { ThemeToggle } from "@/components/theme-toggle";
import { Bell } from "lucide-react";
import { ApresentarButton } from "@/components/layout/sidebar-state";
import { getAvisos } from "@/lib/avisos";
import { FaixaAvisos } from "@/components/avisos/faixa-avisos";
import { SinoAvisos } from "@/components/avisos/sino-avisos";

// Sino com os avisos (NDFs a vencer/vencidas + NETs a zerar): clicando, abre
// uma coluna a direita. Carrega em paralelo (Suspense) para nao atrasar a pagina.
async function SinoComAvisos() {
  const avisos = await getAvisos().catch(() => null);
  return <SinoAvisos avisos={avisos} />;
}

function SinoCarregando() {
  return (
    <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card/60">
      <Bell size={16} />
    </span>
  );
}

export function Topbar({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <header className="sticky top-14 z-30 border-b border-border/70 bg-background/70 backdrop-blur-xl print:hidden ocultar-em-apresentacao">
      <div className="flex items-center justify-between gap-4 px-6 py-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
          {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-3">
          <ApresentarButton />
          <Suspense fallback={<SinoCarregando />}>
            <SinoComAvisos />
          </Suspense>
          <ThemeToggle />
        </div>
      </div>
      <Suspense fallback={null}>
        <FaixaAvisos />
      </Suspense>
    </header>
  );
}

"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

// Contagem regressiva ao vivo ate 00:00 (horario de Brasilia) do dia do vencimento.
export function ContagemRegressiva({ vencimento }: { vencimento: string }) {
  const alvo = new Date(`${vencimento}T00:00:00-03:00`).getTime();
  const [agora, setAgora] = useState<number | null>(null);

  useEffect(() => {
    // Hora so no navegador (evita diferenca entre servidor e tela).
    const tick = () => setAgora(Date.now());
    const t0 = setTimeout(tick, 0);
    const t = setInterval(tick, 1000);
    return () => {
      clearTimeout(t0);
      clearInterval(t);
    };
  }, []);

  if (agora === null) return <span className="tabular-nums text-muted">--</span>;
  const resto = alvo - agora;
  if (resto <= 0) {
    const vencido = agora - alvo >= 86400000;
    return (
      <span className={cn("font-bold", vencido ? "text-danger" : "text-warning")}>{vencido ? "VENCIDA" : "VENCE HOJE"}</span>
    );
  }
  const s = Math.floor(resto / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const seg = s % 60;
  const p = (n: number) => String(n).padStart(2, "0");
  return (
    <span className={cn("font-semibold tabular-nums", d < 1 ? "text-danger" : d < 3 ? "text-warning" : "text-primary")}>
      {d > 0 && `${d}d `}
      {p(h)}h {p(m)}m {p(seg)}s
    </span>
  );
}

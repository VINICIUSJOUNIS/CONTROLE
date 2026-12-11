"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ChevronLeft, ChevronRight, ExternalLink } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/field";
import { cn } from "@/lib/utils";
import { formatarValor } from "@/lib/hedge-cambial/formatar";
import type { GrupoDia, Motivo, ResumoDia } from "@/lib/hedge-cambial/day-trade";

const COR_MOTIVO: Record<Motivo, string> = {
  "DATA DO LANÇAMENTO": "bg-primary/15 text-primary",
  "FIXAÇÃO NO DIA": "bg-success/15 text-success",
  "INCLUÍDO NO DIA": "bg-warning/15 text-warning",
  "ALTERADO NO DIA": "bg-border/60 text-muted",
};

function somarDias(dia: string, n: number) {
  const d = new Date(`${dia}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

const SEMANA = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
const diaPorExtenso = (dia: string) =>
  `${dia.split("-").reverse().join("/")} - ${SEMANA[new Date(`${dia}T12:00:00Z`).getUTCDay()]}`;

export function DayTradeView({
  dia,
  hoje,
  grupos,
  resumo,
  total,
}: {
  dia: string;
  hoje: string;
  grupos: GrupoDia[];
  resumo: ResumoDia[];
  total: number;
}) {
  const router = useRouter();
  const [carregando, startTransition] = useTransition();
  const ir = (novo: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(novo)) return;
    startTransition(() => router.push(`/hedge-cambial/day-trade?dia=${novo}`));
  };

  return (
    <>
      <Card className="flex flex-wrap items-end gap-3 p-4">
        <div>
          <Label htmlFor="dia">DIA</Label>
          <div className="flex items-center gap-1">
            <Button variant="outline" size="sm" title="Dia anterior" onClick={() => ir(somarDias(dia, -1))}>
              <ChevronLeft size={14} />
            </Button>
            <Input id="dia" type="date" value={dia} max={hoje} onChange={(e) => ir(e.target.value)} className="w-40" />
            <Button variant="outline" size="sm" title="Próximo dia" disabled={dia >= hoje} onClick={() => ir(somarDias(dia, 1))}>
              <ChevronRight size={14} />
            </Button>
            {dia !== hoje && (
              <Button variant="outline" size="sm" onClick={() => ir(hoje)}>
                Hoje
              </Button>
            )}
          </div>
        </div>
        <div className="pb-1 text-sm">
          <span className="font-semibold">{diaPorExtenso(dia)}</span>
          <span className="ml-2 text-muted">
            {carregando ? "carregando..." : `${total} lançamento(s) em ${grupos.length} aba(s)`}
          </span>
        </div>
      </Card>

      <div className={cn("grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7", carregando && "opacity-60")}>
        {resumo.map((r) => (
          <Card key={r.label} className="p-3">
            <p className="text-[11px] font-medium uppercase text-muted">{r.label}</p>
            <p className={cn("mt-1 text-lg font-semibold tabular-nums", r.valor < 0 && "text-danger")}>
              {r.valor ? formatarValor(r.valor, r.formato) : "-"}
            </p>
            {r.detalhe && <p className="text-[11px] text-muted">{r.detalhe}</p>}
          </Card>
        ))}
      </div>

      {grupos.length === 0 && (
        <Card className="p-8 text-center text-sm text-muted">Nada foi feito no Hedge neste dia.</Card>
      )}

      {grupos.map((g) => (
        <Card key={g.slug} className={cn("overflow-hidden", carregando && "opacity-60")}>
          <div className="flex items-center justify-between border-b border-border px-4 py-2">
            <h3 className="text-sm font-semibold">
              {g.label} <span className="font-normal text-muted">({g.linhas.length})</span>
            </h3>
            <Link href={`/hedge-cambial/${g.slug}`} className="inline-flex items-center gap-1 text-xs text-primary hover:underline">
              Abrir aba <ExternalLink size={12} />
            </Link>
          </div>
          <div className="max-h-[60vh] overflow-auto">
            <table className="w-full text-xs">
              <thead className="sticky top-0 z-10 bg-card">
                <tr className="border-b border-border text-left text-muted">
                  <th className="sticky left-0 z-[1] bg-card px-2 py-2 font-medium">O QUE FOI FEITO</th>
                  {g.colunas.map((c) => (
                    <th key={c.key} className="whitespace-nowrap px-2 py-2 font-medium">
                      {c.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {g.linhas.map((l) => (
                  <tr key={l.id} className="border-b border-border/60 align-top hover:bg-border/20">
                    <td className="sticky left-0 z-[1] bg-card px-2 py-1.5">
                      <div className="flex flex-col gap-0.5">
                        {l.motivos.map((m) => (
                          <span key={m} className={cn("w-fit whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] font-semibold", COR_MOTIVO[m])}>
                            {m}
                          </span>
                        ))}
                        {l.fixacoesDoDia.map((f) => (
                          <span key={f} className="whitespace-nowrap text-[10px] text-success">
                            {f}
                          </span>
                        ))}
                      </div>
                    </td>
                    {g.colunas.map((c) => {
                      const v = l.valores[c.key];
                      const numero = typeof v === "number";
                      return (
                        <td
                          key={c.key}
                          className={cn("whitespace-nowrap px-2 py-1.5", numero && "text-right tabular-nums", numero && (v as number) < 0 && "text-danger")}
                        >
                          {typeof v === "string" && v.length > 40 ? <span title={v}>{v.slice(0, 40)}...</span> : formatarValor(v ?? null, c.formato)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ))}
    </>
  );
}

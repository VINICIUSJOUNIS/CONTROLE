import Link from "next/link";
import { AlertTriangle, ArrowDownCircle, ArrowUpCircle, CalendarClock } from "lucide-react";
import { ContagemRegressiva } from "@/components/avisos/contagem-regressiva";
import { AvisoNdf, getAvisos } from "@/lib/avisos";
import { formatarValor } from "@/lib/hedge-cambial/formatar";
import { cn } from "@/lib/utils";

const dataBr = (iso: string) => iso.split("-").reverse().join("/");

// NDFs agrupadas por vencimento (um aviso por data).
function porVencimento(lista: AvisoNdf[]) {
  const m = new Map<string, AvisoNdf[]>();
  for (const a of lista) m.set(a.vencimento, [...(m.get(a.vencimento) ?? []), a]);
  return Array.from(m.entries());
}

// Faixa fixa no topo de todas as telas com os avisos que pedem acao:
// NET a zerar (comprar/vender bolsa ou dolar) e NDFs a vencer/vencidas.
export async function FaixaAvisos() {
  let avisos;
  try {
    avisos = await getAvisos();
  } catch {
    return null;
  }
  const nets = avisos.nets.filter((n) => n.acao);
  const aVencer = porVencimento(avisos.aVencer);
  const vencidas = porVencimento(avisos.vencidas);
  if (!nets.length && !aVencer.length && !vencidas.length) return null;

  const item = "flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs transition-colors hover:brightness-125";

  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-border/60 px-6 py-2">
      <Link href="/avisos" className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-muted hover:text-primary">
        Avisos
      </Link>

      {nets.map((n) => {
        const comprar = n.ordem.startsWith("COMPRAR");
        const Icone = comprar ? ArrowUpCircle : ArrowDownCircle;
        return (
          <Link
            key={n.tipo}
            href="/avisos"
            title={n.oQueFazer}
            className={cn(item, comprar ? "border-primary/40 bg-primary/10 text-primary" : "border-danger/40 bg-danger/10 text-danger")}
          >
            <Icone size={14} />
            <span className="font-bold">{n.ordem}</span>
            <span className="tabular-nums">
              {n.tipo === "sacas"
                ? `${Math.abs(n.lotes ?? 0)} lote(s) - NET ${formatarValor(n.valor, "sacas")} sc`
                : `US$ ${formatarValor(Math.abs(n.valor), "num2")} - NET ${formatarValor(n.valor, "usd")}`}
            </span>
          </Link>
        );
      })}

      {vencidas.map(([venc, lista]) => (
        <Link
          key={`v-${venc}`}
          href="/avisos"
          className={cn(item, "border-danger/40 bg-danger/10 text-danger")}
          title="NDF vencida ainda com status A LIQUIDAR"
        >
          <AlertTriangle size={14} />
          <span className="font-bold">NDF VENCIDA {dataBr(venc)}</span>
          <span>{lista.length} contrato(s) a liquidar</span>
        </Link>
      ))}

      {aVencer.map(([venc, lista]) => {
        const saldo = lista.reduce((s, a) => s + a.saldoUsd, 0);
        const dias = lista[0].dias;
        return (
          <Link
            key={venc}
            href="/avisos"
            className={cn(
              item,
              dias <= 1 ? "border-danger/40 bg-danger/10 text-danger" : "border-warning/40 bg-warning/10 text-warning"
            )}
            title={lista.map((a) => `${a.corretora} ${formatarValor(a.saldoUsd, "usd")}`).join("\n")}
          >
            <CalendarClock size={14} />
            <span className="font-bold">NDF vence {dataBr(venc)}</span>
            <span className="text-foreground/80">
              {lista.length} contrato(s) - saldo {formatarValor(saldo, "usd")}
            </span>
            <ContagemRegressiva vencimento={venc} />
          </Link>
        );
      })}
    </div>
  );
}

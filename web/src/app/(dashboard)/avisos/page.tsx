import Link from "next/link";
import { AlertTriangle, ArrowDownCircle, ArrowUpCircle, CalendarClock, CheckCircle2, Coffee, DollarSign } from "lucide-react";
import { Topbar } from "@/components/layout/topbar";
import { Card } from "@/components/ui/card";
import { ContagemRegressiva } from "@/components/avisos/contagem-regressiva";
import { AvisoNdf, AvisoNet, DIAS_AVISO_NDF, getAvisos } from "@/lib/avisos";
import { formatarValor } from "@/lib/hedge-cambial/formatar";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

const dataBr = (iso: string) => iso.split("-").reverse().join("/");

function CardNet({ n }: { n: AvisoNet }) {
  const comprar = n.ordem.startsWith("COMPRAR");
  const Icone = n.tipo === "sacas" ? Coffee : DollarSign;
  return (
    <Card className={cn("p-5", n.acao && (comprar ? "border-primary/40" : "border-danger/40"))}>
      <div className="flex items-center gap-2 text-sm font-semibold">
        <Icone size={16} className="text-primary" />
        {n.tipo === "sacas" ? "NET sacas (posição em café)" : "NET dólar (LONG x SHORT)"}
      </div>
      <p className={cn("mt-3 text-2xl font-bold tabular-nums", n.valor < 0 ? "text-danger" : "text-foreground")}>
        {n.tipo === "sacas" ? `${formatarValor(n.valor, "sacas")} sc` : formatarValor(n.valor, "usd")}
      </p>
      <p className="text-xs text-muted">{n.titulo}</p>
      <div
        className={cn(
          "mt-4 flex items-center gap-2 rounded-lg px-3 py-2 text-base font-bold",
          !n.acao ? "bg-white/5 text-muted" : comprar ? "bg-primary/15 text-primary" : "bg-danger/15 text-danger"
        )}
      >
        {!n.acao ? <CheckCircle2 size={18} /> : comprar ? <ArrowUpCircle size={18} /> : <ArrowDownCircle size={18} />}
        {n.ordem}
      </div>
      <p className="mt-2 text-sm">{n.oQueFazer}</p>
    </Card>
  );
}

function TabelaNdf({ lista, vencidas }: { lista: AvisoNdf[]; vencidas?: boolean }) {
  return (
    <div className="overflow-auto">
      <table className="w-full text-xs">
        <thead>
          <tr className="border-b border-border text-left text-muted">
            <th className="px-4 py-2 font-medium">Vencimento</th>
            <th className="px-4 py-2 font-medium">Faltam</th>
            <th className="px-4 py-2 font-medium">Contagem</th>
            <th className="px-4 py-2 font-medium">Compra/Venda</th>
            <th className="px-4 py-2 text-right font-medium">Saldo (US$)</th>
            <th className="px-4 py-2 text-right font-medium">Taxa contratada</th>
            <th className="px-4 py-2 font-medium">Corretora</th>
            <th className="px-4 py-2 font-medium">Contrato</th>
            <th className="px-4 py-2 font-medium">Observação</th>
          </tr>
        </thead>
        <tbody>
          {lista.map((a) => (
            <tr key={a.id} className={cn("border-b border-border/60", vencidas ? "bg-danger/10" : a.dias <= 1 && "bg-warning/10")}>
              <td className="whitespace-nowrap px-4 py-2 font-medium">{dataBr(a.vencimento)}</td>
              <td className={cn("whitespace-nowrap px-4 py-2 font-semibold", a.dias <= 1 ? "text-danger" : "text-warning")}>
                {a.dias < 0 ? `vencida há ${-a.dias} dia(s)` : a.dias === 0 ? "vence hoje" : `${a.dias} dia(s)`}
              </td>
              <td className="whitespace-nowrap px-4 py-2">
                <ContagemRegressiva vencimento={a.vencimento} />
              </td>
              <td className="px-4 py-2">{a.tipo || (a.saldoUsd > 0 ? "COMPRA" : "VENDA")}</td>
              <td className={cn("px-4 py-2 text-right tabular-nums", a.saldoUsd < 0 && "text-danger")}>
                {formatarValor(a.saldoUsd, "usd")}
              </td>
              <td className="px-4 py-2 text-right tabular-nums">{a.taxa ? formatarValor(a.taxa, "num4") : "-"}</td>
              <td className="px-4 py-2">{a.corretora}</td>
              <td className="px-4 py-2">{a.contrato}</td>
              <td className="px-4 py-2 text-muted">{a.observacao}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function AvisosPage() {
  const avisos = await getAvisos();
  const { aVencer, vencidas, nets } = avisos;

  return (
    <div className="flex flex-col">
      <Topbar title="Avisos" subtitle={`O que precisa de atenção hoje (${dataBr(avisos.hoje)})`} />
      <div className="space-y-6 p-6">
        <section className="space-y-3">
          <h2 className="text-sm font-semibold">
            Posição - o que fazer para zerar{" "}
            <Link href="/hedge-cambial" className="ml-2 text-xs font-normal text-primary hover:underline">
              ver Dashboard Hedge
            </Link>
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {nets.map((n) => (
              <CardNet key={n.tipo} n={n} />
            ))}
          </div>
        </section>

        <Card className="overflow-hidden">
          <div className="flex items-center gap-2 border-b border-border px-4 py-3 text-sm font-semibold">
            <CalendarClock size={16} className="text-primary" />
            NDFs a vencer nos próximos {DIAS_AVISO_NDF} dias
            <Link href="/hedge-cambial/trava-ndf-us-nayme" className="ml-auto text-xs font-normal text-primary hover:underline">
              abrir Trava NDF
            </Link>
          </div>
          {aVencer.length === 0 ? (
            <p className="px-4 py-6 text-sm text-muted">Nenhuma NDF em aberto vence nos próximos {DIAS_AVISO_NDF} dias.</p>
          ) : (
            <TabelaNdf lista={aVencer} />
          )}
          <p className="border-t border-border px-4 py-2 text-[11px] text-muted">
            Contagem até 00:00 (Brasília) do dia do vencimento. A liquidação usa a PTAX de venda do dia útil anterior ao vencimento.
          </p>
        </Card>

        {vencidas.length > 0 && (
          <Card className="overflow-hidden border-danger/40">
            <div className="flex items-center gap-2 border-b border-border px-4 py-3 text-sm font-semibold text-danger">
              <AlertTriangle size={16} />
              NDFs vencidas ainda com status A LIQUIDAR
            </div>
            <TabelaNdf lista={vencidas} vencidas />
            <p className="border-t border-border px-4 py-2 text-[11px] text-muted">
              Lance a liquidação (nível venda) e mude o status para LIQUIDADA na Trava NDF.
            </p>
          </Card>
        )}
      </div>
    </div>
  );
}

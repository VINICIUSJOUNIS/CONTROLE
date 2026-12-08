"use client";

import { useEffect, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  Bell,
  CalendarClock,
  CheckCircle2,
  X,
} from "lucide-react";
import { ContagemRegressiva } from "@/components/avisos/contagem-regressiva";
import type { Avisos, AvisoNdf } from "@/lib/avisos";
import { formatarValor } from "@/lib/hedge-cambial/formatar";
import { cn } from "@/lib/utils";

const dataBr = (iso: string) => iso.split("-").reverse().join("/");

function porVencimento(lista: AvisoNdf[]) {
  const m = new Map<string, AvisoNdf[]>();
  for (const a of lista)
    m.set(a.vencimento, [...(m.get(a.vencimento) ?? []), a]);
  return Array.from(m.entries());
}

const botao =
  "relative flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card/60 transition-colors hover:border-primary/40 hover:bg-accent-soft";

// Coluna de avisos fixa: aberta/fechada fica guardado no navegador e vale
// para todas as telas (so fecha no X ou no sino).
const CHAVE = "avisos-coluna-fixa";
const ouvintes = new Set<() => void>();
const lerFixo = () => localStorage.getItem(CHAVE) === "1";
function gravarFixo(v: boolean) {
  localStorage.setItem(CHAVE, v ? "1" : "0");
  ouvintes.forEach((f) => f());
}
function assinar(f: () => void) {
  ouvintes.add(f);
  return () => {
    ouvintes.delete(f);
  };
}

// Sino do topo: abre/fecha a coluna fixa de avisos (NET a zerar e NDFs a vencer).
export function SinoAvisos({ avisos }: { avisos: Avisos | null }) {
  const aberto = useSyncExternalStore(assinar, lerFixo, () => false);
  const setAberto = (v: boolean | ((x: boolean) => boolean)) =>
    gravarFixo(typeof v === "function" ? v(aberto) : v);

  // Abre espaco a direita para a coluna nao cobrir a tela (ver globals.css).
  useEffect(() => {
    document.body.classList.toggle("avisos-abertos", aberto);
    return () => document.body.classList.remove("avisos-abertos");
  }, [aberto]);

  const total = avisos?.total ?? 0;
  const nets = avisos?.nets ?? [];
  const aVencer = porVencimento(avisos?.aVencer ?? []);
  const vencidas = porVencimento(avisos?.vencidas ?? []);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setAberto((v) => !v)}
        title="Avisos"
        aria-label="Avisos"
        className={botao}
      >
        <Bell size={16} />
        {total > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white">
            {total}
          </span>
        )}
      </button>

      {aberto &&
        createPortal(
          <aside className="coluna-avisos fixed bottom-0 right-0 top-14 print:hidden z-50 flex w-[420px] max-w-full flex-col border-l border-border bg-background/95 shadow-2xl backdrop-blur-xl">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <span className="flex items-center gap-2 text-sm font-semibold">
                <Bell size={16} className="text-primary" /> Avisos
              </span>
              <div className="flex items-center gap-3">
                <Link
                  href="/avisos"
                  onClick={() => setAberto(false)}
                  className="text-xs text-primary hover:underline"
                >
                  ver detalhes
                </Link>
                <button
                  type="button"
                  onClick={() => setAberto(false)}
                  aria-label="Fechar avisos"
                  className="rounded p-1 text-muted hover:bg-white/10 hover:text-foreground"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {!avisos ? (
              <p className="px-4 py-6 text-sm text-muted">
                Não foi possível carregar os avisos.
              </p>
            ) : (
              <div className="flex-1 space-y-3 overflow-y-auto p-4">
                {/* NETs: o que fazer */}
                {nets.map((n) => {
                  const comprar = n.ordem.startsWith("COMPRAR");
                  const Icone = !n.acao
                    ? CheckCircle2
                    : comprar
                      ? ArrowUpCircle
                      : ArrowDownCircle;
                  return (
                    <div
                      key={n.tipo}
                      className={cn(
                        "rounded-lg border p-3",
                        !n.acao
                          ? "border-border"
                          : comprar
                            ? "border-primary/40 bg-primary/10"
                            : "border-danger/40 bg-danger/10",
                      )}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs text-muted">
                        <span>
                          {n.tipo === "sacas" ? "NET sacas" : "NET dólar"}
                        </span>
                        <span
                          className={cn(
                            "font-semibold tabular-nums",
                            n.valor < 0 ? "text-danger" : "text-foreground",
                          )}
                        >
                          {n.tipo === "sacas"
                            ? `${formatarValor(n.valor, "sacas")} sc`
                            : formatarValor(n.valor, "usd")}
                        </span>
                      </div>
                      <div
                        className={cn(
                          "mt-1 flex items-center gap-2 text-sm font-bold",
                          !n.acao
                            ? "text-muted"
                            : comprar
                              ? "text-primary"
                              : "text-danger",
                        )}
                      >
                        <Icone size={16} />
                        {n.ordem}
                        {n.acao &&
                          n.tipo === "sacas" &&
                          ` - ${Math.abs(n.lotes ?? 0)} lote(s)`}
                        {n.acao &&
                          n.tipo === "dolar" &&
                          ` - ${formatarValor(Math.abs(n.valor), "usd")}`}
                      </div>
                      <p className="mt-1 text-xs text-foreground/80">
                        {n.oQueFazer}
                      </p>
                    </div>
                  );
                })}

                {/* NDFs vencidas */}
                {vencidas.map(([venc, lista]) => (
                  <div
                    key={`v-${venc}`}
                    className="rounded-lg border border-danger/40 bg-danger/10 p-3"
                  >
                    <div className="flex items-center gap-2 text-sm font-bold text-danger">
                      <AlertTriangle size={16} /> NDF vencida em {dataBr(venc)}
                    </div>
                    <p className="mt-1 text-xs">
                      {lista.length} contrato(s) ainda A LIQUIDAR: lance a
                      liquidação na Trava NDF.
                    </p>
                  </div>
                ))}

                {/* NDFs a vencer */}
                {aVencer.length === 0 ? (
                  <div className="flex items-center gap-2 rounded-lg border border-border p-3 text-xs text-muted">
                    <CalendarClock size={16} /> Nenhuma NDF vence nos próximos 5
                    dias.
                  </div>
                ) : (
                  aVencer.map(([venc, lista]) => (
                    <div
                      key={venc}
                      className={cn(
                        "rounded-lg border p-3",
                        lista[0].dias <= 1
                          ? "border-danger/40 bg-danger/10"
                          : "border-warning/40 bg-warning/10",
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-2 text-sm font-bold">
                          <CalendarClock size={16} /> NDF vence {dataBr(venc)}
                        </span>
                        <ContagemRegressiva vencimento={venc} />
                      </div>
                      <ul className="mt-2 space-y-0.5 text-xs">
                        {lista.map((a) => (
                          <li
                            key={a.id}
                            className="flex justify-between gap-2 tabular-nums"
                          >
                            <span>
                              {a.tipo || (a.saldoUsd > 0 ? "COMPRA" : "VENDA")}{" "}
                              - {a.corretora}
                              {a.taxa
                                ? ` @ ${formatarValor(a.taxa, "num4")}`
                                : ""}
                            </span>
                            <span
                              className={a.saldoUsd < 0 ? "text-danger" : ""}
                            >
                              {formatarValor(a.saldoUsd, "usd")}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))
                )}
              </div>
            )}
          </aside>,
          document.body,
        )}
    </div>
  );
}

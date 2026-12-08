// Avisos do sistema (sino do topo e pagina /avisos):
// - NDFs em aberto (TRAVA NDF US$ NAYME, status A LIQUIDAR com saldo) que
//   vencem nos proximos DIAS_AVISO_NDF dias, e as ja vencidas sem liquidar;
// - NET sacas e NET dolar do Dashboard Hedge (mesma conta da tela do
//   Dashboard) e o que fazer para zerar cada um.

import { cache } from "react";
import { ndfAberta, num, Registro, SACAS_LOTE, travaSaldo, txt } from "@/lib/hedge-cambial/config";
import { calcularDashboard } from "@/lib/hedge-cambial/dashboard";
import { ctxDe, getParametros, getRegistros, getRegistrosPorAba } from "@/lib/hedge-cambial/data";

export const DIAS_AVISO_NDF = 5;

export type AvisoNdf = {
  id: string;
  vencimento: string;
  dias: number;
  tipo: string;
  saldoUsd: number;
  taxa: number | null;
  corretora: string;
  contrato: string;
  observacao: string;
};

export type AvisoNet = {
  tipo: "sacas" | "dolar";
  valor: number;
  /** Precisa de acao (ha algo a travar). */
  acao: boolean;
  /** Lotes inteiros para zerar o NET sacas (+ comprar, - vender). */
  lotes?: number;
  /** Ordem em destaque: COMPRAR/VENDER BOLSA, COMPRAR/VENDER DOLAR ou NADA A FAZER. */
  ordem: string;
  titulo: string;
  oQueFazer: string;
};

export type Avisos = {
  hoje: string;
  aVencer: AvisoNdf[];
  vencidas: AvisoNdf[];
  nets: AvisoNet[];
  total: number;
};

function hojeBrasil() {
  // Data de hoje no fuso de Brasilia (o servidor da Vercel roda em UTC).
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

function diasAte(de: string, ate: string) {
  const a = Date.UTC(+de.slice(0, 4), +de.slice(5, 7) - 1, +de.slice(8, 10));
  const b = Date.UTC(+ate.slice(0, 4), +ate.slice(5, 7) - 1, +ate.slice(8, 10));
  return Math.round((b - a) / 86400000);
}

const fmt = (v: number, casas = 2) => v.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });

function ndfsAviso(rows: Registro[], hoje: string) {
  const aVencer: AvisoNdf[] = [];
  const vencidas: AvisoNdf[] = [];
  rows.forEach(({ id, dados: d }) => {
    if (!ndfAberta(d)) return;
    const vencimento = txt(d, "vencimento");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(vencimento)) return;
    const dias = diasAte(hoje, vencimento);
    if (dias > DIAS_AVISO_NDF) return;
    const aviso: AvisoNdf = {
      id,
      vencimento,
      dias,
      tipo: txt(d, "tipo"),
      saldoUsd: travaSaldo(d),
      taxa: num(d, "nivelUsd") || num(d, "nivelVenda"),
      corretora: txt(d, "corretora"),
      contrato: txt(d, "contrato"),
      observacao: txt(d, "observacao"),
    };
    (dias < 0 ? vencidas : aVencer).push(aviso);
  });
  const porData = (a: AvisoNdf, b: AvisoNdf) => a.vencimento.localeCompare(b.vencimento);
  return { aVencer: aVencer.sort(porData), vencidas: vencidas.sort(porData) };
}

// NET sacas: positivo = comprado em cafe (perde se NY cair) -> vender lotes em
// NY; negativo = vendido (perde se NY subir) -> comprar lotes. So se trava em
// lotes inteiros de 283,5 sacas: abaixo de meio lote nao ha o que fazer.
function avisoNetSacas(net: number): AvisoNet {
  const lotes = Math.round(net / SACAS_LOTE);
  if (lotes === 0)
    return {
      tipo: "sacas",
      valor: net,
      acao: false,
      lotes: 0,
      ordem: "NADA A FAZER",
      titulo: "NET sacas zerado",
      oQueFazer: `Menos de meio lote (${fmt(SACAS_LOTE / 2, 2)} sc). Nada a fazer em bolsa.`,
    };
  const comprado = net > 0;
  return {
    tipo: "sacas",
    valor: net,
    acao: true,
    lotes: -lotes,
    ordem: comprado ? "VENDER BOLSA" : "COMPRAR BOLSA",
    titulo: comprado ? "Comprado em café" : "Vendido em café",
    oQueFazer: comprado
      ? `Vender ${Math.abs(lotes)} lote(s) KC em NY (${fmt(Math.abs(lotes) * SACAS_LOTE)} sc) para zerar. Risco atual: perder se NY cair.`
      : `Comprar ${Math.abs(lotes)} lote(s) KC em NY (${fmt(Math.abs(lotes) * SACAS_LOTE)} sc) para zerar. Risco atual: perder se NY subir.`,
  };
}

// NET dolar: negativo = mais dolar a pagar/entregar do que a receber (short) ->
// perde se o dolar subir -> comprar US$ (NDF de compra). Positivo = long ->
// perde se o dolar cair -> vender US$ (NDF de venda).
function avisoNetDolar(net: number): AvisoNet {
  if (Math.abs(net) < 0.5)
    return { tipo: "dolar", valor: net, acao: false, ordem: "NADA A FAZER", titulo: "NET dólar zerado", oQueFazer: "Nada a fazer." };
  const short = net < 0;
  return {
    tipo: "dolar",
    valor: net,
    acao: true,
    ordem: short ? "COMPRAR DÓLAR" : "VENDER DÓLAR",
    titulo: short ? "Vendido em dólar (short)" : "Comprado em dólar (long)",
    oQueFazer: short
      ? `Comprar US$ ${fmt(-net)} (NDF de compra) para zerar. Risco atual: perder se o dólar subir.`
      : `Vender US$ ${fmt(net)} (NDF de venda) para zerar. Risco atual: perder se o dólar cair.`,
  };
}

// cache: o sino e a faixa de avisos fazem uma unica leitura por pagina.
export const getAvisos = cache(async (): Promise<Avisos> => {
  const hoje = hojeBrasil();
  const [abas, parametros, ndfRows] = await Promise.all([
    getRegistrosPorAba(),
    getParametros(),
    getRegistros("trava-ndf-us-nayme"),
  ]);
  // Mesma conta da tela Dashboard Hedge.
  const dashboard = calcularDashboard(abas, ctxDe(parametros), parametros.posicaoB3);
  const { aVencer, vencidas } = ndfsAviso(ndfRows, hoje);
  const nets = [avisoNetSacas(dashboard.netSacas), avisoNetDolar(dashboard.netDolar)];
  const total = aVencer.length + vencidas.length + nets.filter((n) => n.acao).length;
  return { hoje, aVencer, vencidas, nets, total };
});

export async function getAvisosCount(): Promise<number> {
  try {
    return (await getAvisos()).total;
  } catch {
    return 0;
  }
}

// DAY TRADE: tudo o que foi feito no Hedge em um dia (pedido do usuario em 11/12/2026).
// Junta, de todas as abas, os lancamentos:
//  - com a DATA da operacao no dia;
//  - com fixacao feita no dia (historico do botao Fixar parcial, em Cafes a fixar);
//  - incluidos ou alterados no sistema no dia (horario de Brasilia).
// Nao ha historico de alteracoes campo a campo: "alterado no dia" mostra o lancamento
// como esta agora.

import { AbaConfig, Ctx, Dados, Formato, HEDGE_ABAS, n0, num, txt, Valor } from "@/lib/hedge-cambial/config";

export type RegistroDia = { id: string; aba: string; createdAt: Date; updatedAt: Date; dados: Dados };

export type Motivo = "DATA DO LANÇAMENTO" | "FIXAÇÃO NO DIA" | "INCLUÍDO NO DIA" | "ALTERADO NO DIA";

export type ColunaDia = { key: string; label: string; formato?: Formato; numero: boolean };
export type LinhaDia = { id: string; motivos: Motivo[]; valores: Record<string, Valor>; fixacoesDoDia: string[] };
export type GrupoDia = { slug: string; label: string; colunas: ColunaDia[]; linhas: LinhaDia[] };
export type ResumoDia = { label: string; valor: number; formato: Formato; detalhe?: string };

const FMT_DIA = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" });
/** Dia (AAAA-MM-DD) de um instante, no horario de Brasilia. */
export const diaBrasil = (d: Date) => FMT_DIA.format(d);

/** "11/12/2026: 56,00 sc a R$ ..." -> linhas do historico de fixacoes que sao do dia. */
function fixacoesDoDia(d: Dados, dia: string): string[] {
  const br = dia.split("-").reverse().join("/");
  return txt(d, "fixacoes")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.startsWith(`${br}:`));
}

/** Sacas de uma linha do historico ("dd/mm/aaaa: 1.234,56 sc a R$ ..."). */
export function sacasDaFixacao(linha: string): number {
  const m = linha.match(/:\s*([\d.]+,\d+|[\d.]+)\s*sc/);
  if (!m) return 0;
  return Number(m[1].replace(/\./g, "").replace(",", ".")) || 0;
}

function colunasDe(config: AbaConfig): ColunaDia[] {
  const campos = new Map(config.campos.map((c) => [c.key, c]));
  const calcs = new Map(config.calculados.map((c) => [c.key, c]));
  return config.colunas.map((key) => {
    const c = campos.get(key);
    const k = calcs.get(key);
    const formato: Formato | undefined = c ? (c.tipo === "data" ? "data" : c.formato) : k?.formato;
    return { key, label: c?.label ?? k?.label ?? key, formato, numero: !!k || c?.tipo === "numero" };
  });
}

export function montarDayTrade(registros: RegistroDia[], dia: string, ctx: Ctx) {
  const grupos: GrupoDia[] = [];
  const doDia: Record<string, { dados: Dados; motivos: Motivo[]; fix: string[] }[]> = {};

  for (const r of registros) {
    const config = HEDGE_ABAS[r.aba];
    if (!config) continue; // cadastros e abas fora do menu
    const motivos: Motivo[] = [];
    if (txt(r.dados, "data") === dia) motivos.push("DATA DO LANÇAMENTO");
    const fix = r.aba === "cafes-a-fixar-nayme" ? fixacoesDoDia(r.dados, dia) : [];
    if (fix.length) motivos.push("FIXAÇÃO NO DIA");
    const criado = diaBrasil(r.createdAt) === dia;
    if (criado) motivos.push("INCLUÍDO NO DIA");
    else if (diaBrasil(r.updatedAt) === dia) motivos.push("ALTERADO NO DIA");
    if (!motivos.length) continue;
    (doDia[r.aba] ??= []).push({ dados: r.dados, motivos, fix });

    const grupo = grupos.find((g) => g.slug === r.aba) ?? (grupos.push({ slug: r.aba, label: config.label, colunas: colunasDe(config), linhas: [] }), grupos.at(-1)!);
    const valores: Record<string, Valor> = {};
    for (const col of grupo.colunas) {
      const calc = config.calculados.find((c) => c.key === col.key);
      valores[col.key] = calc ? calc.calc(r.dados, ctx) : (r.dados[col.key] ?? null);
    }
    grupo.linhas.push({ id: r.id, motivos, valores, fixacoesDoDia: fix });
  }

  // Ordem das abas = ordem do menu.
  const ordem = Object.keys(HEDGE_ABAS);
  grupos.sort((a, b) => ordem.indexOf(a.slug) - ordem.indexOf(b.slug));

  // Resumo do dia: so operacoes com DATA no dia (e fixacoes feitas no dia).
  const comData = (aba: string) => (doDia[aba] ?? []).filter((x) => x.motivos.includes("DATA DO LANÇAMENTO")).map((x) => x.dados);
  const somaDe = (rows: Dados[], key: string) => rows.reduce((s, d) => s + n0(d, key), 0);
  const ndf = comData("trava-ndf-us-nayme");
  const bolsa = comData("bolsa-ny-nayme");
  const fixacoes = (doDia["cafes-a-fixar-nayme"] ?? []).flatMap((x) => x.fix);
  const recebidoAFixar = comData("cafes-a-fixar-nayme");

  const resumo: ResumoDia[] = [
    { label: "Compras em R$ (sacas)", valor: somaDe(comData("compras-em-reais-nayme"), "sacas"), formato: "sacas", detalhe: `${comData("compras-em-reais-nayme").length} lançamento(s)` },
    { label: "Vendas MI (sacas)", valor: somaDe(comData("venda-mi"), "sacas"), formato: "sacas", detalhe: `${comData("venda-mi").length} lançamento(s)` },
    { label: "Vendas ME (sacas)", valor: somaDe(comData("vendas-merc-externo-nayme"), "quant"), formato: "sacas", detalhe: `${comData("vendas-merc-externo-nayme").length} lançamento(s)` },
    { label: "Café recebido a fixar (sacas)", valor: -somaDe(recebidoAFixar, "qtdAFixar") || 0, formato: "sacas", detalhe: `${recebidoAFixar.length} lançamento(s)` },
    { label: "Fixações no dia (sacas)", valor: fixacoes.reduce((s, l) => s + sacasDaFixacao(l), 0), formato: "sacas", detalhe: `${fixacoes.length} fixação(ões)` },
    { label: "NDF / travas (US$)", valor: somaDe(ndf, "valorUsd"), formato: "usd", detalhe: `${ndf.length} operação(ões) - compra +, venda -` },
    { label: "Bolsa NY (lotes)", valor: bolsa.reduce((s, d) => s + (num(d, "lotes") ?? 0), 0), formato: "lotes", detalhe: `${bolsa.length} operação(ões)` },
  ];

  return { grupos, resumo, total: grupos.reduce((s, g) => s + g.linhas.length, 0) };
}

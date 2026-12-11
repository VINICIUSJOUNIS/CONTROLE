// Abas da planilha PLANILHA_HEDGE_NAYME, na mesma ordem e com os mesmos titulos.
// A aba DASHBOARD corresponde ao item "Dashboard Hedge" (/hedge-cambial).
// RESUMO TRADES saiu do menu em 11/12/2026 (pedido do usuario); no lugar entrou
// DAY TRADE (/hedge-cambial/day-trade). Os 6 registros antigos continuam no banco.
export const hedgeCambialAbas = [
  { slug: "trava-ndf-us-nayme", label: "TRAVA NDF US$ NAYME" },
  { slug: "estoque-cafe-nayme", label: "ESTOQUE CAFÉ NAYME" },
  { slug: "venda-mi", label: "VENDA MI" },
  { slug: "vendas-merc-externo-nayme", label: "VENDAS MERC. EXTERNO NAYME" },
  { slug: "bolsa-ny-nayme", label: "BOLSA NY - NAYME" },
  { slug: "compras-em-reais-nayme", label: "COMPRAS EM R$ - NAYME" },
  { slug: "cafes-a-fixar-nayme", label: "CAFÉS A FIXAR - NAYME" },
  { slug: "endividamento-nayme", label: "ENDIVIDAMENTO NAYME" },
  { slug: "compras-futuras", label: "COMPRAS FUTURAS" },
  { slug: "vendas-futuras", label: "VENDAS FUTURAS" },
] as const;

export function getHedgeCambialAba(slug: string) {
  return hedgeCambialAbas.find((a) => a.slug === slug);
}

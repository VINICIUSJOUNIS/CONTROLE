// Aba DASHBOARD da planilha: posicao em sacas (NAYME) e LONG x SHORT DOLAR,
// calculados a partir dos lancamentos das outras abas.
// Correcoes em relacao a planilha (ver comentarios em cada linha):
// - NET GERAL = SUM(B12:B13) somava o sintetico duas vezes (aba SINTETICO
//   retirada do sistema, junto com as linhas SINTETICO e PRE FIXACAO SINTETICO);
// - "bolsa set/25" e "POSICAO B3" eram numeros
//   digitados (0) - agora sao calculados/parametro;
// - PRE-FIXACAO usava o preco medio de venda ME (com diferencial); agora usa NY atual;
// - juros do ACC nao entram no painel nem no NET dolar (decisao do usuario, 07/12/2026);
// - Med_dolar (cotacao "dados de acoes" quebrada, #VALUE!) virou o parametro
//   dolar do dia (PTAX); as referencias a planilhas externas [1] e [2]
//   (RELATORIO HEDGE NAYME 2023 / 28-04-2025) foram trocadas pelas abas daqui.
import {
  aFixarSaldo,
  bolsaSacas,
  Ctx,
  Dados,
  endivSaldo,
  estoqueMovimento,
  LB_SACA,
  meTotal,
  n0,
  num,
  PARCIAL_COMPRA,
  PARCIAL_FUTURAS,
  PARCIAL_VENDA_ME,
  PARCIAL_VENDA_MI,
  sacasPendentes,
  travaSaldo,
  txt,
} from "@/lib/hedge-cambial/config";

export type LinhaDashboard = {
  label: string;
  valor: number | null;
  aba?: string;
  ajuda?: string;
  /** Linha so informativa - nao soma no NET. */
  foraDoNet?: boolean;
};

export type Dashboard = {
  sacas: LinhaDashboard[];
  netSacas: number;
  dolar: LinhaDashboard[];
  netDolar: number;
  precos: LinhaDashboard[];
};

const soma = (rows: Dados[], f: (d: Dados) => number | null) => rows.reduce((s, d) => s + (f(d) ?? 0), 0);
const com = (rows: Dados[], key: string, valor: string) => rows.filter((d) => txt(d, key) === valor);

export function calcularDashboard(abas: Record<string, Dados[]>, ctx: Ctx, posicaoB3Usd: number | null): Dashboard {
  const r = (slug: string) => abas[slug] ?? [];

  const estoque = soma(r("estoque-cafe-nayme"), estoqueMovimento);
  // Planilha: SUM(B) - SUMIF(O,"ENTREGUE",B) = sacas ainda nao entregues
  // (ENTREGUE PARCIAL: desconta so as sacas ja entregues)
  const comprasR = soma(r("compras-em-reais-nayme"), (d) => sacasPendentes(d, PARCIAL_COMPRA));
  // Planilha: SUM(B) - SUMIF(J,"LIQUIDADO",B)
  // (LIQUIDADO PARCIAL: desconta so as sacas ja liquidadas)
  const comprasFut = soma(r("compras-futuras"), (d) => sacasPendentes(d, PARCIAL_FUTURAS));
  // Planilha: SUMIF(O,"A FIXAR",D)
  const aFixar = soma(com(r("cafes-a-fixar-nayme"), "status", "A FIXAR"), aFixarSaldo);
  // Planilha: -SUM(B) + SUMIF(O,"EMBARCADO",B) = -(nao embarcadas)
  // (EMBARCADO PARCIAL: desconta so as sacas ja embarcadas)
  const vendaMi = -soma(r("venda-mi"), (d) => sacasPendentes(d, PARCIAL_VENDA_MI));
  // Planilha: -SUMIF(S,"FIXADO",B)
  const vendasMe = r("vendas-merc-externo-nayme");
  // PORTO PARCIAL: a parte que ainda nao foi para o porto continua vendida (como FIXADO);
  // a parte no porto ja saiu do estoque (VENDAS EXTERNAS).
  const vendaMeSacas =
    -soma(com(vendasMe, "status", "FIXADO"), (d) => num(d, "quant")) -
    soma(com(vendasMe, "status", PARCIAL_VENDA_ME.parcial), (d) => sacasPendentes(d, PARCIAL_VENDA_ME));
  // Venda ME "A FIXAR" (preco a fixar, PTBF): trava so o diferencial - o risco
  // de NY continua com a Nayme ate a fixacao. Enquanto o cafe esta em estoque, o
  // estoque ja carrega essa exposicao, entao a venda nao entra no NET (como na
  // planilha). Depois de embarcada, o cafe sai do estoque mas o preco segue
  // aberto: volta para o NET como posicao comprada (+sacas) ate fixar.
  const meAFixar = com(vendasMe, "status", "A FIXAR");
  const embarcada = (d: Dados) => txt(d, "dataEmb") !== "" && txt(d, "dataEmb") <= ctx.hoje;
  const meAFixarEmbarcada = soma(meAFixar.filter(embarcada), (d) => num(d, "quant"));
  const meAFixarEstoque = soma(meAFixar.filter((d) => !embarcada(d)), (d) => num(d, "quant"));
  // Planilha: -SUM(B) + SUMIF(J,"LIQUIDADO",B)
  const vendaFut = -soma(r("vendas-futuras"), (d) => sacasPendentes(d, PARCIAL_FUTURAS));
  // Planilha: SUM(C) da BOLSA NY
  const bolsa = soma(r("bolsa-ny-nayme"), bolsaSacas);

  const sacas: LinhaDashboard[] = [
    { label: "ESTOQUE", valor: estoque, aba: "estoque-cafe-nayme" },
    { label: "COMPRAS EM R$", valor: comprasR, aba: "compras-em-reais-nayme", ajuda: "Compradas e ainda não entregues." },
    { label: "COMPRAS FUTURA", valor: comprasFut, aba: "compras-futuras", ajuda: "Não liquidadas." },
    { label: "CAFÉS A FIXAR", valor: aFixar, aba: "cafes-a-fixar-nayme", ajuda: "Saldo a fixar (status A FIXAR)." },
    { label: "VENDA MI", valor: vendaMi, aba: "venda-mi", ajuda: "Vendas ainda não embarcadas." },
    { label: "VENDA ME USD", valor: vendaMeSacas, aba: "vendas-merc-externo-nayme", ajuda: "Vendas externas com status FIXADO." },
    {
      label: "VENDA ME A FIXAR EMBARCADA",
      valor: meAFixarEmbarcada,
      aba: "vendas-merc-externo-nayme",
      ajuda: "Embarcada com preço ainda a fixar: risco de NY continua (posição comprada).",
    },
    { label: "VENDA FUTURA", valor: vendaFut, aba: "vendas-futuras", ajuda: "Não liquidadas." },
    { label: "BOLSA NY", valor: bolsa, aba: "bolsa-ny-nayme" },
  ];
  sacas.push({
    label: "VENDA ME A FIXAR (a embarcar)",
    valor: meAFixarEstoque,
    aba: "vendas-merc-externo-nayme",
    ajuda: "Informativo, fora do NET: só o diferencial está travado; o NY segue no estoque até a fixação.",
    foraDoNet: true,
  });
  // Planilha: NET = SUM(B4:B12) e NET GERAL = SUM(B12:B13) (sintetico em dobro).
  const netSacas = sacas.reduce((s, l) => s + (l.foraDoNet ? 0 : (l.valor ?? 0)), 0);

  // ----- LONG X SHORT DOLAR -----
  const endiv = r("endividamento-nayme");
  const acc = soma(endiv, endivSaldo); // Planilha: SUM(L:L)
  // Planilha: SUMIF PORTO + CLIENTE + FINANCIADO + PAGO - SUMIF("-LIQUIDADO")
  // (o ultimo nunca casava - removido).
  // PORTO PARCIAL entra aqui com o valor inteiro (venda com preco, parte ja no porto).
  const clientePorto = ["PORTO PARCIAL", "PORTO", "CLIENTE", "FINANCIADO", "PAGO"].reduce(
    (s, st) => s + soma(com(vendasMe, "status", st), meTotal),
    0
  );
  const vendasFixadasUsd = soma(com(vendasMe, "status", "FIXADO"), meTotal);
  const ndf = soma(r("trava-ndf-us-nayme"), travaSaldo); // Planilha: SUM(E2:E9990)

  // Preco medio de venda (US$/saca) das vendas FIXADAS: J1/H1 da aba ME.
  const fixadoSacas = soma(com(vendasMe, "status", "FIXADO"), (d) => num(d, "quant"));
  const precoMedioVenda = fixadoSacas ? vendasFixadasUsd / fixadoSacas : null;

  // Planilha: G8 = -(BOLSA NY sacas x preco medio de venda ME). A posicao em
  // bolsa vira dolar ao ser fixada; o valor correto e o da bolsa (NY atual
  // x 1,3228), sem o diferencial. Sem NY informado, cai no criterio da planilha.
  const precoNySaca = ctx.ny !== null ? ctx.ny * LB_SACA : precoMedioVenda;
  const preFixacao = precoNySaca === null ? null : -(bolsa * precoNySaca);

  const dolar: LinhaDashboard[] = [
    { label: "ACC", valor: acc, aba: "endividamento-nayme", ajuda: "Saldo a liquidar dos ACC." },
    {
      label: "CLIENTE+PORTO",
      valor: clientePorto,
      aba: "vendas-merc-externo-nayme",
      ajuda: "Vendas externas com status PORTO PARCIAL, PORTO, CLIENTE, FINANCIADO e PAGO.",
    },
    { label: "VENDAS FIXADAS", valor: vendasFixadasUsd, aba: "vendas-merc-externo-nayme" },
    { label: "NDF/US$", valor: ndf, aba: "trava-ndf-us-nayme", ajuda: "Saldo das NDFs/travas em aberto." },
    {
      label: "PRÉ-FIXAÇÃO",
      valor: preFixacao,
      aba: "bolsa-ny-nayme",
      ajuda: ctx.ny !== null ? "-(Bolsa NY em sacas x NY atual x 1,3228)." : "Sem NY atual: usando o preço médio de venda ME.",
    },
    { label: "POSIÇÃO B3", valor: posicaoB3Usd ?? 0, ajuda: "Parâmetro (US$) - posição em dólar futuro na B3." },
  ];
  const netDolar = dolar.reduce((s, l) => s + (l.foraDoNet ? 0 : (l.valor ?? 0)), 0);

  // ----- Precos medios -----
  // Preco medio de venda geral (R$/saca): vendas ME com status PORTO, CLIENTE e
  // FIXADO convertidas pelo dolar do dia (planilha: mesma conta sobre a planilha externa [2]).
  const geral = vendasMe.filter((d) => ["PORTO PARCIAL", "PORTO", "CLIENTE", "FIXADO"].includes(txt(d, "status")));
  const geralSacas = soma(geral, (d) => num(d, "quant"));
  const precoGeral = ctx.dolar && geralSacas ? (soma(geral, meTotal) * ctx.dolar) / geralSacas : null;

  const compras = r("compras-em-reais-nayme");
  const comprasSacas = soma(compras, (d) => num(d, "sacas"));
  const precoCompra = comprasSacas ? soma(compras, (d) => n0(d, "sacas") * n0(d, "valorSaca")) / comprasSacas : null;
  const precoCompraCusto = precoCompra === null ? null : precoCompra * 1.015;

  const precos: LinhaDashboard[] = [
    { label: "Preço médio de venda (US$/saca)", valor: precoMedioVenda, ajuda: "Vendas externas FIXADAS." },
    { label: "Dólar do dia", valor: ctx.dolar },
    { label: "Preço médio de venda geral (R$/saca)", valor: precoGeral, ajuda: "Vendas ME PORTO + CLIENTE + FIXADO x dólar do dia." },
    { label: "Preço médio de compra (R$/saca)", valor: precoCompra, ajuda: "Todas as compras em R$." },
    {
      label: "Margem média (R$/saca)",
      valor: precoGeral !== null && precoCompra !== null ? precoGeral - precoCompra : null,
    },
    { label: "Preço médio de compra + 1,5% (R$/saca)", valor: precoCompraCusto },
    {
      label: "Média compra US$",
      valor: precoCompraCusto !== null && ctx.dolar ? precoCompraCusto / ctx.dolar : null,
      ajuda: "Preço médio de compra + 1,5% / dólar do dia.",
    },
  ];

  return { sacas, netSacas, dolar, netDolar, precos };
}

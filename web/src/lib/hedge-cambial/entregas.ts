// Entrega de compra -> estoque.
// Quando uma COMPRA EM R$ fica com status ENTREGUE, lanca automaticamente no
// ESTOQUE CAFE NAYME uma linha "ENTREGAS NAYME" com as mesmas sacas (ligada a
// compra por dados.origemCompraId). Se a compra voltar para COMPRADO, mudar de
// sacas ou for excluida, a linha do estoque acompanha (e atualizada/removida).
//
// Vale so para compras incluidas no sistema a partir de 07/12/2026 (pedido do
// usuario em 08/12/2026: "das inclusoes de compra de ontem em diante"). As
// compras carregadas da planilha 07-12-2026 (migration de 07/12 as 10:29) ficam
// de fora: o saldo do estoque foi importado da mesma planilha e ja inclui as
// entregas delas - lancar de novo contaria em dobro.

import { prisma } from "@/lib/prisma";
import { Dados, num, txt } from "@/lib/hedge-cambial/config";

export const ABA_COMPRAS = "compras-em-reais-nayme";
export const ABA_ESTOQUE = "estoque-cafe-nayme";
export const CAMPO_ORIGEM = "origemCompraId";
// Logo depois da carga da planilha 07-12-2026 (registros com createdAt 2026-12-07T13:29:54Z).
export const INICIO_ENTREGA_AUTOMATICA = new Date("2026-12-07T13:30:00.000Z");

function hojeBrasil() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

async function linhaDoEstoque(compraId: string) {
  return prisma.hedgeRegistro.findFirst({ where: { aba: ABA_ESTOQUE, dados: { path: [CAMPO_ORIGEM], equals: compraId } } });
}

/** Acerta a linha ENTREGAS NAYME do estoque de uma compra (cria, atualiza ou remove). */
export async function sincronizarEntregaEstoque(compraId: string) {
  const compra = await prisma.hedgeRegistro.findUnique({ where: { id: compraId } });
  const linha = await linhaDoEstoque(compraId);
  if (!compra || compra.aba !== ABA_COMPRAS) {
    if (linha) await prisma.hedgeRegistro.delete({ where: { id: linha.id } });
    return;
  }
  const d = compra.dados as Dados;
  const sacas = num(d, "sacas");
  const entregue = txt(d, "status") === "ENTREGUE" && !!sacas && sacas > 0;
  const elegivel = compra.createdAt >= INICIO_ENTREGA_AUTOMATICA;

  if (!entregue || !elegivel) {
    if (linha) await prisma.hedgeRegistro.delete({ where: { id: linha.id } });
    return;
  }

  const anterior = (linha?.dados as Dados | undefined) ?? {};
  const oc = txt(d, "ordemCompra");
  const dados: Dados = {
    data: txt(d, "dataEntrega") || txt(anterior, "data") || hojeBrasil(),
    tipo: "ENTREGAS NAYME",
    sacas,
    precoMedio: num(d, "valorSaca"),
    observacao: `Entrega automática da compra${oc ? ` ${oc}` : ""} - ${txt(d, "produtor")}`,
    [CAMPO_ORIGEM]: compraId,
  };
  if (linha) {
    await prisma.hedgeRegistro.update({ where: { id: linha.id }, data: { dados } });
  } else {
    const ultimo = await prisma.hedgeRegistro.aggregate({ where: { aba: ABA_ESTOQUE }, _max: { ordem: true } });
    await prisma.hedgeRegistro.create({ data: { aba: ABA_ESTOQUE, ordem: (ultimo._max.ordem ?? 0) + 1, dados } });
  }
}

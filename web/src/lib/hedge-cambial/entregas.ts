// Entrega de compra -> estoque.
// Quando uma COMPRA EM R$ fica com status ENTREGUE, soma as sacas dela na
// linha ENTREGAS NAYME que ja existe no ESTOQUE CAFE NAYME (nao cria linha
// nova - pedido do usuario em 08/12/2026). Se a compra voltar para COMPRADO,
// mudar de sacas ou for excluida, a diferenca e somada/tirada da mesma linha.
// O quanto cada compra ja somou fica guardado na propria linha do estoque
// (dados.entregasCompras = { idDaCompra: sacas }), para nunca somar duas vezes.
//
// Vale so para compras incluidas no sistema a partir de 07/12/2026 (pedido do
// usuario em 08/12/2026: "das inclusoes de compra de ontem em diante"). As
// compras carregadas da planilha 07-12-2026 (migration de 07/12 as 10:29) ficam
// de fora: o saldo do estoque foi importado da mesma planilha e ja inclui as
// entregas delas - somar de novo contaria em dobro.

import { prisma } from "@/lib/prisma";
import { Dados, num, txt } from "@/lib/hedge-cambial/config";

export const ABA_COMPRAS = "compras-em-reais-nayme";
export const ABA_ESTOQUE = "estoque-cafe-nayme";
/** Campo interno da linha ENTREGAS NAYME: sacas somadas por compra. */
export const CAMPO_ENTREGAS = "entregasCompras";
// Logo depois da carga da planilha 07-12-2026 (registros com createdAt 2026-12-07T13:29:54Z).
export const INICIO_ENTREGA_AUTOMATICA = new Date("2026-12-07T13:30:00.000Z");

type Mapa = Record<string, number>;

function mapaDe(d: Dados): Mapa {
  const v = (d as Record<string, unknown>)[CAMPO_ENTREGAS];
  return v && typeof v === "object" && !Array.isArray(v) ? { ...(v as Mapa) } : {};
}

const arred = (v: number) => Math.round(v * 1000) / 1000;

/** Soma/tira da linha ENTREGAS NAYME as sacas entregues de uma compra. */
export async function sincronizarEntregaEstoque(compraId: string) {
  const compra = await prisma.hedgeRegistro.findUnique({ where: { id: compraId } });
  let devido = 0;
  if (compra && compra.aba === ABA_COMPRAS && compra.createdAt >= INICIO_ENTREGA_AUTOMATICA) {
    const d = compra.dados as Dados;
    const sacas = num(d, "sacas") ?? 0;
    if (txt(d, "status") === "ENTREGUE" && sacas > 0) devido = sacas;
  }

  const linhas = await prisma.hedgeRegistro.findMany({ where: { aba: ABA_ESTOQUE }, orderBy: { ordem: "asc" } });
  const entregas = linhas.filter((l) => txt(l.dados as Dados, "tipo") === "ENTREGAS NAYME");
  // A linha que ja tem esta compra; senao a que ja recebe entregas automaticas; senao a primeira ENTREGAS NAYME.
  const linha =
    entregas.find((l) => compraId in mapaDe(l.dados as Dados)) ??
    entregas.find((l) => Object.keys(mapaDe(l.dados as Dados)).length > 0) ??
    entregas[0];

  const mapa = linha ? mapaDe(linha.dados as Dados) : {};
  const jaSomado = mapa[compraId] ?? 0;
  const diferenca = arred(devido - jaSomado);
  if (diferenca === 0) return;

  if (devido > 0) mapa[compraId] = devido;
  else delete mapa[compraId];

  if (linha) {
    const dados = linha.dados as Dados;
    await prisma.hedgeRegistro.update({
      where: { id: linha.id },
      data: { dados: { ...dados, sacas: arred((num(dados, "sacas") ?? 0) + diferenca), [CAMPO_ENTREGAS]: mapa } },
    });
  } else {
    // Nao ha linha ENTREGAS NAYME: cria a unica.
    const ultimo = await prisma.hedgeRegistro.aggregate({ where: { aba: ABA_ESTOQUE }, _max: { ordem: true } });
    await prisma.hedgeRegistro.create({
      data: {
        aba: ABA_ESTOQUE,
        ordem: (ultimo._max.ordem ?? 0) + 1,
        dados: {
          data: new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date()),
          tipo: "ENTREGAS NAYME",
          sacas: diferenca,
          [CAMPO_ENTREGAS]: mapa,
        },
      },
    });
  }
}

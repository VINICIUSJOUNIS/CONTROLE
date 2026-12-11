// Movimentos automaticos no ESTOQUE CAFE NAYME.
//
// 1) Entrega de compra: quando uma COMPRA EM R$ fica com status ENTREGUE, soma
//    as sacas dela na linha ENTREGAS NAYME que ja existe no estoque (nao cria
//    linha nova - pedido do usuario em 08/12/2026).
// 2) Embarque de venda MI: quando uma VENDA MI fica com status EMBARCADO, soma
//    as sacas dela na linha VENDAS INTERNA que ja existe no estoque (mesmo
//    criterio da compra - pedido do usuario em 11/12/2026). VENDAS INTERNA e
//    tipo de saida: o saldo do estoque cai pelas mesmas sacas.
//
// Se o status voltar (COMPRADO / A EMBARCAR), as sacas mudarem ou o lancamento
// for excluido, a diferenca e somada/tirada da mesma linha. O quanto cada
// lancamento ja somou fica guardado na propria linha do estoque
// (dados.entregasCompras / dados.embarquesVendas = { id: sacas }), para nunca
// somar duas vezes.
//
// Vale so para lancamentos incluidos no sistema a partir de 07/12/2026
// ("das inclusoes de ontem em diante"). Os carregados da planilha 07-12-2026
// (migration de 07/12 as 10:29) ficam de fora: o saldo do estoque foi importado
// da mesma planilha e ja os inclui - somar de novo contaria em dobro.

import { prisma } from "@/lib/prisma";
import { Dados, num, Parcial, PARCIAL_COMPRA, PARCIAL_VENDA_MI, sacasMovimentadas, txt } from "@/lib/hedge-cambial/config";

export const ABA_COMPRAS = "compras-em-reais-nayme";
export const ABA_VENDA_MI = "venda-mi";
export const ABA_ESTOQUE = "estoque-cafe-nayme";
/** Campo interno da linha ENTREGAS NAYME: sacas somadas por compra. */
export const CAMPO_ENTREGAS = "entregasCompras";
/** Campo interno da linha VENDAS INTERNA: sacas somadas por venda MI. */
export const CAMPO_EMBARQUES = "embarquesVendas";
/** Campos internos do estoque que a edicao manual da linha deve preservar. */
export const CAMPOS_INTERNOS_ESTOQUE = [CAMPO_ENTREGAS, CAMPO_EMBARQUES];
// Logo depois da carga da planilha 07-12-2026 (registros com createdAt 2026-12-07T13:29:54Z).
export const INICIO_ENTREGA_AUTOMATICA = new Date("2026-12-07T13:30:00.000Z");

// Status parcial (ENTREGUE PARCIAL / EMBARCADO PARCIAL): so as sacas informadas
// como ja entregues/embarcadas vao para o estoque.
type Regra = { aba: string; parcial: Parcial; tipoEstoque: string; campo: string };

const REGRAS: Record<string, Regra> = {
  [ABA_COMPRAS]: { aba: ABA_COMPRAS, parcial: PARCIAL_COMPRA, tipoEstoque: "ENTREGAS NAYME", campo: CAMPO_ENTREGAS },
  [ABA_VENDA_MI]: { aba: ABA_VENDA_MI, parcial: PARCIAL_VENDA_MI, tipoEstoque: "VENDAS INTERNA", campo: CAMPO_EMBARQUES },
};

/** A aba gera movimento automatico no estoque? */
export const geraMovimentoEstoque = (aba: string) => aba in REGRAS;

type Mapa = Record<string, number>;

function mapaDe(d: Dados, campo: string): Mapa {
  const v = (d as Record<string, unknown>)[campo];
  return v && typeof v === "object" && !Array.isArray(v) ? { ...(v as Mapa) } : {};
}

const arred = (v: number) => Math.round(v * 1000) / 1000;

/** Soma/tira da linha do estoque as sacas de um lancamento (compra entregue ou venda MI embarcada). */
export async function sincronizarEstoque(aba: string, registroId: string) {
  const regra = REGRAS[aba];
  if (!regra) return;
  const reg = await prisma.hedgeRegistro.findUnique({ where: { id: registroId } });
  let devido = 0;
  if (reg && reg.aba === regra.aba && reg.createdAt >= INICIO_ENTREGA_AUTOMATICA) {
    devido = Math.max(sacasMovimentadas(reg.dados as Dados, regra.parcial), 0);
  }

  const linhas = await prisma.hedgeRegistro.findMany({ where: { aba: ABA_ESTOQUE }, orderBy: { ordem: "asc" } });
  const doTipo = linhas.filter((l) => txt(l.dados as Dados, "tipo") === regra.tipoEstoque);
  // A linha que ja tem este lancamento; senao a que ja recebe automaticos; senao a primeira do tipo.
  const linha =
    doTipo.find((l) => registroId in mapaDe(l.dados as Dados, regra.campo)) ??
    doTipo.find((l) => Object.keys(mapaDe(l.dados as Dados, regra.campo)).length > 0) ??
    doTipo[0];

  const mapa = linha ? mapaDe(linha.dados as Dados, regra.campo) : {};
  const jaSomado = mapa[registroId] ?? 0;
  const diferenca = arred(devido - jaSomado);
  if (diferenca === 0) return;

  if (devido > 0) mapa[registroId] = devido;
  else delete mapa[registroId];

  if (linha) {
    const dados = linha.dados as Dados;
    await prisma.hedgeRegistro.update({
      where: { id: linha.id },
      data: { dados: { ...dados, sacas: arred((num(dados, "sacas") ?? 0) + diferenca), [regra.campo]: mapa } },
    });
  } else {
    // Nao ha linha desse tipo: cria a unica.
    const ultimo = await prisma.hedgeRegistro.aggregate({ where: { aba: ABA_ESTOQUE }, _max: { ordem: true } });
    await prisma.hedgeRegistro.create({
      data: {
        aba: ABA_ESTOQUE,
        ordem: (ultimo._max.ordem ?? 0) + 1,
        dados: {
          data: new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date()),
          tipo: regra.tipoEstoque,
          sacas: diferenca,
          [regra.campo]: mapa,
        },
      },
    });
  }
}

/** Compatibilidade: entrega de compra -> ENTREGAS NAYME. */
export const sincronizarEntregaEstoque = (compraId: string) => sincronizarEstoque(ABA_COMPRAS, compraId);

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
// Lancamentos que vieram da planilha (carga de 07/12/2026 ou antes): o saldo do
// estoque foi importado da mesma planilha e ja inclui o que eles tinham
// entregue/embarcado naquele momento. Por isso o estoque anda so pela DIFERENCA
// entre o que saiu agora e o que ja tinha saido na carga (dados.baseEstoque,
// gravado na primeira edicao depois da carga). Ex.: venda que estava a embarcar
// na planilha e foi embarcada no sistema lanca tudo; a que ja estava EMBARCADO
// nao lanca de novo; se voltar para A EMBARCAR, devolve as sacas ao estoque.
// (Ate 11/12/2026 os lancamentos da carga eram ignorados por completo - errado
// para os que estavam pendentes na planilha; corrigido a pedido do usuario.)
// Lancamentos incluidos no sistema depois da carga tem base 0.

import { prisma } from "@/lib/prisma";
import { Dados, num, Parcial, PARCIAL_COMPRA, PARCIAL_VENDA_MI, sacasMovimentadas, txt } from "@/lib/hedge-cambial/config";

export const ABA_COMPRAS = "compras-em-reais-nayme";
export const ABA_VENDA_MI = "venda-mi";
export const ABA_ESTOQUE = "estoque-cafe-nayme";
/** Campo interno da linha ENTREGAS NAYME: sacas somadas por compra. */
export const CAMPO_ENTREGAS = "entregasCompras";
/** Campo interno da linha VENDAS INTERNA: sacas somadas por venda MI. */
export const CAMPO_EMBARQUES = "embarquesVendas";
/** Campo interno da compra/venda da carga: sacas que ja estavam no saldo importado. */
export const CAMPO_BASE = "baseEstoque";
/** Campos internos que a edicao manual do lancamento deve preservar. */
export const CAMPOS_INTERNOS_ESTOQUE = [CAMPO_ENTREGAS, CAMPO_EMBARQUES, CAMPO_BASE];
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

/**
 * Base a gravar ao editar um lancamento da carga: o que ele tinha entregue/embarcado
 * antes desta (primeira) edicao. Lancamentos novos ou que ja tem base: nada a gravar.
 */
export function baseNaPrimeiraEdicao(aba: string, atual: { createdAt: Date; dados: unknown }): number | null {
  const regra = REGRAS[aba];
  if (!regra || atual.createdAt >= INICIO_ENTREGA_AUTOMATICA) return null;
  const d = atual.dados as Dados;
  const ja = num(d, CAMPO_BASE);
  return ja ?? sacasMovimentadas(d, regra.parcial);
}

/** Soma/tira da linha do estoque as sacas de um lancamento (compra entregue ou venda MI embarcada). */
export async function sincronizarEstoque(aba: string, registroId: string) {
  const regra = REGRAS[aba];
  if (!regra) return;
  const reg = await prisma.hedgeRegistro.findUnique({ where: { id: registroId } });
  let devido = 0;
  if (reg && reg.aba === regra.aba) {
    const d = reg.dados as Dados;
    const agora = sacasMovimentadas(d, regra.parcial);
    // Sem base gravada = lancamento da carga nunca editado: igual ao que ja estava no saldo.
    const base = reg.createdAt >= INICIO_ENTREGA_AUTOMATICA ? 0 : num(d, CAMPO_BASE) ?? agora;
    devido = arred(agora - base);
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

  if (devido !== 0) mapa[registroId] = devido;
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

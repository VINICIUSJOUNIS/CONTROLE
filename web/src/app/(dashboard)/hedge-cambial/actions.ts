"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import {
  aplicarFixacaoParcial,
  CADASTROS,
  Dados,
  FixacaoParcial,
  getAbaConfig,
  HEDGE_ABAS,
  normalizarDados,
} from "@/lib/hedge-cambial/config";
import {
  ABA_ESTOQUE,
  baseNaPrimeiraEdicao,
  CAMPO_BASE,
  CAMPOS_INTERNOS_ESTOQUE,
  geraMovimentoEstoque,
  sincronizarEstoque,
} from "@/lib/hedge-cambial/entregas";
import { abaDoCadastro, getCadastro, getCadastrosDaAba, PARAMETROS } from "@/lib/hedge-cambial/data";

export type Resultado = { ok: true } | { ok: false; erro: string };

function revalidar(aba?: string) {
  revalidatePath("/hedge-cambial");
  if (aba) revalidatePath(`/hedge-cambial/${aba}`);
}

export async function salvarRegistro(aba: string, id: string | null, entrada: Record<string, unknown>): Promise<Resultado> {
  const config = getAbaConfig(aba);
  if (!config) return { ok: false, erro: "Aba inválida." };
  if (config.origem) return { ok: false, erro: config.origem.texto };
  const atual = id ? await prisma.hedgeRegistro.findUnique({ where: { id } }) : null;
  if (id && (!atual || atual.aba !== aba)) return { ok: false, erro: "Lançamento não encontrado." };
  const r = normalizarDados(config, entrada, await getCadastrosDaAba(config), atual?.dados as Dados | undefined);
  if ("erro" in r) return { ok: false, erro: r.erro };

  // Linhas ENTREGAS NAYME / VENDAS INTERNA do estoque: mantem o controle dos
  // lancamentos automaticos (compras entregues, vendas MI embarcadas) ao editar.
  for (const campo of CAMPOS_INTERNOS_ESTOQUE) {
    const v = (atual?.dados as Record<string, unknown> | undefined)?.[campo];
    if (v !== undefined && v !== null) (r.dados as Record<string, unknown>)[campo] = v;
  }
  // Compra/venda MI da carga da planilha: guarda o que ja estava no saldo importado do estoque.
  if (atual && geraMovimentoEstoque(aba)) {
    const base = baseNaPrimeiraEdicao(aba, atual);
    if (base !== null) r.dados[CAMPO_BASE] = base;
  }

  let salvoId = id;
  if (id) {
    await prisma.hedgeRegistro.update({ where: { id }, data: { dados: r.dados } });
  } else {
    const ultimo = await prisma.hedgeRegistro.aggregate({ where: { aba }, _max: { ordem: true } });
    salvoId = (await prisma.hedgeRegistro.create({ data: { aba, ordem: (ultimo._max.ordem ?? 0) + 1, dados: r.dados } })).id;
  }
  if (geraMovimentoEstoque(aba) && salvoId) {
    await sincronizarEstoque(aba, salvoId);
    revalidar(ABA_ESTOQUE);
  }
  revalidar(aba);
  return { ok: true };
}

// Fixacao parcial de um cafe a fixar: a conta e refeita aqui sobre o registro gravado.
export async function fixarParcial(id: string, f: FixacaoParcial): Promise<Resultado> {
  const aba = "cafes-a-fixar-nayme";
  const config = getAbaConfig(aba)!;
  const atual = await prisma.hedgeRegistro.findUnique({ where: { id } });
  if (!atual || atual.aba !== aba) return { ok: false, erro: "Lançamento não encontrado." };
  const novo = aplicarFixacaoParcial(atual.dados as Dados, f);
  if ("erro" in novo) return { ok: false, erro: novo.erro };
  const r = normalizarDados(config, novo.dados, await getCadastrosDaAba(config), atual.dados as Dados);
  if ("erro" in r) return { ok: false, erro: r.erro };
  // Mesmo controle do salvarRegistro: preserva a base da carga e leva a fixacao ao estoque
  // (ENTREGAS A FIXAR -> ENTREGAS NAYME).
  const base = baseNaPrimeiraEdicao(aba, atual);
  if (base !== null) r.dados[CAMPO_BASE] = base;
  await prisma.hedgeRegistro.update({ where: { id }, data: { dados: r.dados } });
  await sincronizarEstoque(aba, id);
  revalidar(ABA_ESTOQUE);
  revalidar(aba);
  return { ok: true };
}

export async function excluirRegistro(aba: string, id: string): Promise<Resultado> {
  const origem = getAbaConfig(aba)?.origem;
  if (origem) return { ok: false, erro: origem.texto };
  const atual = await prisma.hedgeRegistro.findUnique({ where: { id } });
  if (!atual || atual.aba !== aba) return { ok: false, erro: "Lançamento não encontrado." };
  await prisma.hedgeRegistro.delete({ where: { id } });
  if (geraMovimentoEstoque(aba)) {
    await sincronizarEstoque(aba, id); // tira do estoque o que o lancamento tinha somado, se houver
    revalidar(ABA_ESTOQUE);
  }
  revalidar(aba);
  return { ok: true };
}

export async function salvarParametros(entrada: {
  dolar: number | null;
  dolarData: string | null;
  ny: number | null;
  posicaoB3: number | null;
}): Promise<Resultado> {
  const pares: [string, number | string | null][] = [
    [PARAMETROS.dolar, entrada.dolar],
    [PARAMETROS.dolarData, entrada.dolarData],
    [PARAMETROS.ny, entrada.ny],
    [PARAMETROS.posicaoB3, entrada.posicaoB3],
  ];
  for (const [chave, v] of pares) {
    if (typeof v === "number" && !Number.isFinite(v)) return { ok: false, erro: "Valor inválido." };
    if (chave === PARAMETROS.dolar && typeof v === "number" && (v <= 0 || v > 50)) return { ok: false, erro: "Dólar fora da faixa." };
  }
  await prisma.$transaction(
    pares.map(([chave, v]) =>
      prisma.hedgeParametro.upsert({
        where: { chave },
        create: { chave, valor: v === null ? "" : String(v) },
        update: { valor: v === null ? "" : String(v) },
      })
    )
  );
  revalidatePath("/hedge-cambial", "layout");
  return { ok: true };
}

// Grava so o dolar do dia (usado na TRAVA NDF), sem mexer nos outros parametros.
export async function salvarDolarDoDia(dolar: number, data: string | null): Promise<Resultado> {
  if (!Number.isFinite(dolar) || dolar <= 0 || dolar > 50) return { ok: false, erro: "Dólar fora da faixa." };
  if (data && !/^\d{4}-\d{2}-\d{2}$/.test(data)) return { ok: false, erro: "Data inválida." };
  await prisma.$transaction([
    prisma.hedgeParametro.upsert({
      where: { chave: PARAMETROS.dolar },
      create: { chave: PARAMETROS.dolar, valor: String(dolar) },
      update: { valor: String(dolar) },
    }),
    prisma.hedgeParametro.upsert({
      where: { chave: PARAMETROS.dolarData },
      create: { chave: PARAMETROS.dolarData, valor: data ?? "" },
      update: { valor: data ?? "" },
    }),
  ]);
  revalidatePath("/hedge-cambial", "layout");
  return { ok: true };
}

// PTAX de venda mais recente publicada pelo Banco Central (ultimos 10 dias,
// para cobrir fins de semana e feriados).
export async function buscarPtax(): Promise<{ ok: true; dolar: number; data: string } | { ok: false; erro: string }> {
  const fmt = (d: Date) =>
    `${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}-${d.getFullYear()}`;
  const fim = new Date();
  const ini = new Date(fim.getTime() - 10 * 86400000);
  const url =
    "https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/CotacaoDolarPeriodo(dataInicial=@dataInicial,dataFinalCotacao=@dataFinalCotacao)" +
    `?@dataInicial='${fmt(ini)}'&@dataFinalCotacao='${fmt(fim)}'&$format=json&$select=cotacaoVenda,dataHoraCotacao`;
  try {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) return { ok: false, erro: "Banco Central indisponível. Informe o dólar manualmente." };
    const json = (await res.json()) as { value?: { cotacaoVenda: number; dataHoraCotacao: string }[] };
    const ultimo = json.value?.at(-1);
    if (!ultimo) return { ok: false, erro: "PTAX não encontrada. Informe o dólar manualmente." };
    return { ok: true, dolar: ultimo.cotacaoVenda, data: ultimo.dataHoraCotacao.slice(0, 10) };
  } catch {
    return { ok: false, erro: "Falha ao consultar o Banco Central. Informe o dólar manualmente." };
  }
}

// ---- Cadastros (ex.: corretoras da Trava NDF) ----
function revalidarCadastro(cadastro: keyof typeof CADASTROS) {
  for (const aba of Object.values(HEDGE_ABAS)) {
    if (aba.campos.some((c) => c.cadastro === cadastro)) revalidar(aba.slug);
  }
}

export async function adicionarItemCadastro(cadastro: string, nome: string): Promise<Resultado> {
  if (!(cadastro in CADASTROS)) return { ok: false, erro: "Cadastro inválido." };
  const c = cadastro as keyof typeof CADASTROS;
  const limpo = nome.replace(/\s+/g, " ").trim().toUpperCase();
  if (!limpo) return { ok: false, erro: "Informe o nome." };
  if (limpo.length > 60) return { ok: false, erro: "Nome muito longo." };
  const existentes = await getCadastro(c);
  if (existentes.some((e) => e.toUpperCase() === limpo)) return { ok: false, erro: `"${limpo}" já está cadastrada.` };
  const aba = abaDoCadastro(c);
  const ultimo = await prisma.hedgeRegistro.aggregate({ where: { aba }, _max: { ordem: true } });
  await prisma.hedgeRegistro.create({ data: { aba, ordem: (ultimo._max.ordem ?? 0) + 1, dados: { nome: limpo } } });
  revalidarCadastro(c);
  return { ok: true };
}

// Remove da lista de opcoes. Lancamentos antigos com esse nome continuam como estao.
export async function excluirItemCadastro(cadastro: string, nome: string): Promise<Resultado> {
  if (!(cadastro in CADASTROS)) return { ok: false, erro: "Cadastro inválido." };
  const c = cadastro as keyof typeof CADASTROS;
  await prisma.hedgeRegistro.deleteMany({ where: { aba: abaDoCadastro(c), dados: { path: ["nome"], equals: nome } } });
  revalidarCadastro(c);
  return { ok: true };
}

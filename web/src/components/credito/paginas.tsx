// Telas da Analise de Credito, compartilhadas pela Nayme Exportadora (/credito)
// e pelo Armazem (/armazem). Cada empresa le as proprias tabelas.
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Topbar } from "@/components/layout/topbar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AnaliseView } from "@/components/credito/analise-view";
import { ComparativoTabela } from "@/components/credito/comparativo-tabela";
import { EnviarPdfs } from "@/components/credito/enviar-pdfs";
import { ExcluirMes } from "@/components/credito/excluir-mes";
import { cn } from "@/lib/utils";
import { listarRegistrosCredito, listarTrimestresCredito } from "@/lib/credito/dados";
import { ENTIDADE, type Entidade } from "@/lib/credito/entidade";
import { analisar, formatar, rotuloCompetencia, type Analise } from "@/lib/credito/calculos";
import {
  analisarTrimestrePdf,
  colunasMensais,
  colunasTrimestrais,
  linhasComparativo,
  rotuloTrimestre,
  somaDosMeses,
} from "@/lib/credito/comparativo";

const SUBTITULO_LISTA: Record<Entidade, string> = {
  nayme: "Balanço e DRE mensais e trimestrais lidos do PDF pela IA, com indicadores de crédito explicados",
  armazem: "Armazéns Gerais Nayme - balanço e DRE mensais e trimestrais, com indicadores de crédito explicados",
};

function resumo(a: Analise) {
  const ind = (k: string) => a.secoes.flatMap((s) => s.indicadores).find((i) => i.chave === k);
  return {
    meses: a.periodo.meses,
    total: a.ativo.find((l) => l.nivel === 0)?.valor ?? 0,
    rl: a.dre.find((l) => l.rotulo === "Receita Líquida")?.valor ?? 0,
    ll: a.dre.find((l) => l.rotulo === "Lucro Líquido do Período")?.valor ?? 0,
    ncg: ind("ncg")?.valor ?? null,
    liq: ind("liquidezCorrente")?.valor ?? null,
  };
}

const CABECALHO = ["Ativo total", "Receita líquida", "Lucro líquido", "NCG", "Liquidez corrente"];

export async function CreditoListaPagina({ entidade }: { entidade: Entidade }) {
  const base = ENTIDADE[entidade].base;
  const [registros, trimestres] = await Promise.all([listarRegistrosCredito(entidade), listarTrimestresCredito(entidade)]);
  const linhas = registros.map((r) => ({ r, ...resumo(analisar(r, registros)) })).reverse();
  const linhasTri = trimestres.map((t) => ({ t, ...resumo(analisarTrimestrePdf(t, trimestres, registros)) })).reverse();

  return (
    <>
      <Topbar title="Análise de Crédito" subtitle={SUBTITULO_LISTA[entidade]} />
      <div className="space-y-6 p-6">
        <div className="grid gap-6 xl:grid-cols-2">
          <EnviarPdfs entidade={entidade} />
          <EnviarPdfs entidade={entidade} periodo="trimestre" />
        </div>
        <Card>
          <CardHeader>
            <CardTitle>Trimestres analisados</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            {linhasTri.length === 0 ? (
              <p className="py-4 text-sm text-muted">Nenhum trimestre incluído ainda.</p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-muted">
                    <th className="py-2 text-left font-medium">Trimestre</th>
                    {CABECALHO.map((c) => (
                      <th key={c} className="py-2 text-right font-medium">
                        {c}
                      </th>
                    ))}
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {linhasTri.map(({ t, meses, total, rl, ll, ncg, liq }) => (
                    <tr key={t.id} className="border-b border-border/50">
                      <td className="py-2">
                        <Link href={`${base}/trimestre/${t.trimestre}`} className="font-medium text-primary hover:underline">
                          {rotuloTrimestre(t.trimestre)}
                        </Link>
                        {meses !== 3 && <span className="ml-2 text-xs text-warning">DRE de {meses} meses</span>}
                      </td>
                      <Valores total={total} rl={rl} ll={ll} ncg={ncg} liq={liq} />
                      <td className="py-2 text-right">
                        <ExcluirMes id={t.id} rotulo={rotuloTrimestre(t.trimestre)} entidade={entidade} trimestre />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Meses analisados</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            {linhas.length === 0 ? (
              <p className="py-4 text-sm text-muted">Nenhum mês incluído ainda.</p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-muted">
                    <th className="py-2 text-left font-medium">Competência</th>
                    {CABECALHO.map((c) => (
                      <th key={c} className="py-2 text-right font-medium">
                        {c}
                      </th>
                    ))}
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {linhas.map(({ r, total, rl, ll, ncg, liq }) => (
                    <tr key={r.id} className="border-b border-border/50">
                      <td className="py-2">
                        <Link href={`${base}/${r.competencia}`} className="font-medium text-primary hover:underline">
                          {rotuloCompetencia(r.competencia)}
                        </Link>
                      </td>
                      <Valores total={total} rl={rl} ll={ll} ncg={ncg} liq={liq} />
                      <td className="py-2 text-right">
                        <ExcluirMes id={r.id} rotulo={rotuloCompetencia(r.competencia)} entidade={entidade} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}

function Valores({ total, rl, ll, ncg, liq }: { total: number; rl: number; ll: number; ncg: number | null; liq: number | null }) {
  return (
    <>
      <td className="py-2 text-right tabular-nums">{formatar(total, "moeda")}</td>
      <td className="py-2 text-right tabular-nums">{formatar(rl, "moeda")}</td>
      <td className="py-2 text-right tabular-nums">{formatar(ll, "moeda")}</td>
      <td className="py-2 text-right tabular-nums">{formatar(ncg, "moeda")}</td>
      <td className="py-2 text-right tabular-nums">{formatar(liq, "vezes")}</td>
    </>
  );
}

function Voltar({ entidade, texto }: { entidade: Entidade; texto: string }) {
  return (
    <Link href={ENTIDADE[entidade].base} className="inline-flex items-center gap-1 text-sm text-primary hover:underline print:hidden">
      <ArrowLeft size={14} />
      {texto}
    </Link>
  );
}

export async function CreditoMesPagina({ entidade, competencia }: { entidade: Entidade; competencia: string }) {
  const registros = await listarRegistrosCredito(entidade);
  const registro = registros.find((r) => r.competencia === competencia);
  if (!registro) notFound();
  const analise = analisar(registro, registros);

  return (
    <>
      <Topbar title={`Análise de Crédito - ${rotuloCompetencia(competencia)}`} subtitle={registro.empresa} />
      <div className="space-y-4 p-6">
        <Voltar entidade={entidade} texto="Todos os meses" />
        <AnaliseView analise={analise} />
      </div>
    </>
  );
}

export async function CreditoTrimestrePagina({ entidade, trimestre }: { entidade: Entidade; trimestre: string }) {
  const [trimestres, mensais] = await Promise.all([listarTrimestresCredito(entidade), listarRegistrosCredito(entidade)]);
  const registro = trimestres.find((t) => t.trimestre === trimestre);
  if (!registro) notFound();
  const analise = analisarTrimestrePdf(registro, trimestres, mensais);
  const soma = somaDosMeses(trimestre, mensais);

  return (
    <>
      <Topbar title={`Análise de Crédito - ${rotuloTrimestre(trimestre)}`} subtitle={`${registro.empresa} · balanço e DRE do trimestre acumulado`} />
      <div className="space-y-4 p-6">
        <Voltar entidade={entidade} texto="Todos os meses e trimestres" />
        {soma && <ConferenciaMeses pdf={analise} soma={soma.analise} detalhe={soma.detalhe} parcial={soma.parcial} />}
        <AnaliseView analise={analise} trimestre />
      </div>
    </>
  );
}

// PDF do trimestre x meses ja incluidos: DRE contra a soma dos meses, balanco
// contra o ultimo mes. Diferenca aponta lancamento retroativo ou mes faltando.
function ConferenciaMeses({ pdf, soma, detalhe, parcial }: { pdf: Analise; soma: Analise; detalhe: string; parcial: boolean }) {
  const dre = (a: Analise, r: string) => a.dre.find((l) => l.rotulo === r)?.valor ?? null;
  const bal = (a: Analise, lado: "ativo" | "passivo", r: string) => a[lado].find((l) => l.rotulo === r)?.valor ?? null;
  const linhas = [
    { rotulo: "Receita Líquida", pdf: dre(pdf, "Receita Líquida"), meses: dre(soma, "Receita Líquida") },
    { rotulo: "Lucro Bruto", pdf: dre(pdf, "Lucro Bruto"), meses: dre(soma, "Lucro Bruto") },
    { rotulo: "Lucro Líquido do Período", pdf: dre(pdf, "Lucro Líquido do Período"), meses: dre(soma, "Lucro Líquido do Período") },
    { rotulo: "Total do Ativo (fim do período)", pdf: bal(pdf, "ativo", "Total do Ativo"), meses: bal(soma, "ativo", "Total do Ativo") },
    { rotulo: "Patrimônio Líquido (fim do período)", pdf: bal(pdf, "passivo", "Patrimônio Líquido"), meses: bal(soma, "passivo", "Patrimônio Líquido") },
  ];
  return (
    <Card>
      <CardHeader>
        <CardTitle>Conferência com os meses incluídos</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 overflow-x-auto">
        <p className={cn("text-xs text-muted", parcial && "text-warning")}>
          Meses: {detalhe}
          {parcial ? " - faltam meses do trimestre, a diferença na DRE é esperada." : "."} Balanço comparado com o último mês incluído.
        </p>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-xs text-muted">
              <th className="py-2 text-left font-medium">Conta</th>
              <th className="py-2 text-right font-medium">PDF do trimestre</th>
              <th className="py-2 text-right font-medium">Meses incluídos</th>
              <th className="py-2 text-right font-medium">Diferença</th>
            </tr>
          </thead>
          <tbody>
            {linhas.map((l) => {
              const dif = l.pdf !== null && l.meses !== null ? l.pdf - l.meses : null;
              return (
                <tr key={l.rotulo} className="border-b border-border/50">
                  <td className="py-1.5">{l.rotulo}</td>
                  <td className="py-1.5 text-right tabular-nums">{formatar(l.pdf, "moeda")}</td>
                  <td className="py-1.5 text-right tabular-nums">{formatar(l.meses, "moeda")}</td>
                  <td className={cn("py-1.5 text-right tabular-nums", dif !== null && Math.abs(dif) >= 1 ? "text-warning" : "text-success")}>
                    {dif !== null && Math.abs(dif) < 1 ? "bate" : formatar(dif, "moeda")}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}

export async function ComparativoMensalPagina({ entidade, ano }: { entidade: Entidade; ano?: string }) {
  const registros = await listarRegistrosCredito(entidade);
  const anos = Array.from(new Set(registros.map((r) => r.competencia.slice(0, 4)))).sort();
  const anoSel = ano && anos.includes(ano) ? ano : anos[anos.length - 1];
  // Analise usa o historico inteiro (mes anterior, 12 meses de EBITDA); o filtro so escolhe as colunas.
  const colunas = colunasMensais(registros, ENTIDADE[entidade].base).filter((c) => c.chave.startsWith(anoSel ?? ""));

  return (
    <>
      <Topbar title="Comparativo Mensal" subtitle={`${entidade === "armazem" ? "Armazém" : "Análise de Crédito"} - DRE, balanço e indicadores mês a mês`} />
      <div className="space-y-4 p-6">
        {anos.length > 1 && <SeletorAno anos={anos} atual={anoSel} />}
        {colunas.length === 0 ? (
          <p className="text-sm text-muted">Nenhum mês incluído ainda.</p>
        ) : (
          <>
            <p className="text-xs text-muted">
              Cada coluna é a DRE do mês isolado e o balanço do fim do mês, com os mesmos cálculos da tela de cada mês. A última coluna
              compara os dois meses mais recentes.
            </p>
            <ComparativoTabela colunas={colunas} linhas={linhasComparativo(colunas)} />
          </>
        )}
      </div>
    </>
  );
}

function SeletorAno({ anos, atual }: { anos: string[]; atual?: string }) {
  return (
    <div className="flex gap-2">
      {anos.map((a) => (
        <Link
          key={a}
          href={`?ano=${a}`}
          className={cn("rounded-md border px-3 py-1 text-sm", a === atual ? "border-primary text-primary" : "border-border text-muted hover:text-foreground")}
        >
          {a}
        </Link>
      ))}
    </div>
  );
}

export async function TrimestreAcumuladoPagina({ entidade }: { entidade: Entidade }) {
  const [registros, pdfs] = await Promise.all([listarRegistrosCredito(entidade), listarTrimestresCredito(entidade)]);
  const colunas = colunasTrimestrais(registros, pdfs, ENTIDADE[entidade].base);

  return (
    <>
      <Topbar
        title="Trimestre Acumulado"
        subtitle={`${entidade === "armazem" ? "Armazém" : "Análise de Crédito"} - DRE somada do trimestre e indicadores do período`}
      />
      <div className="space-y-4 p-6">
        {colunas.length === 0 ? (
          <p className="text-sm text-muted">Nenhum mês incluído ainda.</p>
        ) : (
          <>
            <p className="text-xs text-muted">
              Trimestre com PDF próprio: DRE e balanço do PDF do trimestre acumulado. Sem o PDF: DRE somada dos meses e balanço do
              fim do último mês. Prazos, margens e retornos usam o período do
              trimestre (dias e anualização pelos meses somados). Trimestre parcial (em amarelo) soma só os meses já incluídos.
            </p>
            <ComparativoTabela colunas={colunas} linhas={linhasComparativo(colunas)} />
          </>
        )}
      </div>
    </>
  );
}

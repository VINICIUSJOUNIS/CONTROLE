import { Topbar } from "@/components/layout/topbar";
import { DayTradeView } from "@/components/hedge-cambial/day-trade-view";
import { prisma } from "@/lib/prisma";
import { Dados } from "@/lib/hedge-cambial/config";
import { ctxDe, getParametros } from "@/lib/hedge-cambial/data";
import { diaBrasil, montarDayTrade } from "@/lib/hedge-cambial/day-trade";

export const dynamic = "force-dynamic";

export default async function DayTradePage({ searchParams }: { searchParams: Promise<{ dia?: string }> }) {
  const { dia: diaParam } = await searchParams;
  const hoje = diaBrasil(new Date());
  const dia = diaParam && /^\d{4}-\d{2}-\d{2}$/.test(diaParam) ? diaParam : hoje;

  const [rows, parametros] = await Promise.all([
    prisma.hedgeRegistro.findMany({
      where: { NOT: { aba: { startsWith: "cadastro:" } } },
      select: { id: true, aba: true, createdAt: true, updatedAt: true, dados: true },
      orderBy: { ordem: "asc" },
    }),
    getParametros(),
  ]);
  const ctx = ctxDe(parametros);
  const { grupos, resumo, total } = montarDayTrade(
    rows.map((r) => ({ ...r, dados: r.dados as Dados })),
    dia,
    ctx
  );

  return (
    <div className="flex flex-col">
      <Topbar title="DAY TRADE" subtitle="Tudo o que foi feito no Hedge em um dia: operações, fixações, inclusões e alterações" />
      <div className="space-y-6 p-6">
        <DayTradeView dia={dia} hoje={hoje} grupos={grupos} resumo={resumo} total={total} />
      </div>
    </div>
  );
}

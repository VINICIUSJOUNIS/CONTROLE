import { ComparativoMensalPagina } from "@/components/credito/paginas";

export default async function Page({ searchParams }: { searchParams: Promise<{ ano?: string }> }) {
  const { ano } = await searchParams;
  return <ComparativoMensalPagina entidade="armazem" ano={ano} />;
}

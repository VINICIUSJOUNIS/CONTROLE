import { CreditoMesPagina } from "@/components/credito/paginas";

export default async function Page({ params }: { params: Promise<{ competencia: string }> }) {
  const { competencia } = await params;
  return <CreditoMesPagina entidade="armazem" competencia={competencia} />;
}

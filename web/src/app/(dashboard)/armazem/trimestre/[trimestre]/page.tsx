import { CreditoTrimestrePagina } from "@/components/credito/paginas";

export default async function Page({ params }: { params: Promise<{ trimestre: string }> }) {
  const { trimestre } = await params;
  return <CreditoTrimestrePagina entidade="armazem" trimestre={trimestre} />;
}

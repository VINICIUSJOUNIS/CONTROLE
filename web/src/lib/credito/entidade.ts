// Empresas com Analise de Credito. O Armazem (Armazens Gerais Nayme Ltda) e outra
// empresa: tabelas, telas e PDFs proprios, nada se mistura com a Nayme Exportadora.
export const ENTIDADES = ["nayme", "armazem"] as const;
export type Entidade = (typeof ENTIDADES)[number];

export const ehEntidade = (v: unknown): v is Entidade => ENTIDADES.includes(v as Entidade);

type Config = {
  base: string; // rota das telas
  pastaDocumentos: string; // prefixo no bucket credito-documentos
  // Regime tributario: no Simples Nacional o IRPJ e a CSLL estao dentro do DAS
  // (deducoes da receita) e nao ha provisao separada a cobrar.
  regime: "real" | "simples";
  nome: string;
};

export const ENTIDADE: Record<Entidade, Config> = {
  nayme: { base: "/credito", pastaDocumentos: "", regime: "real", nome: "Nayme Exportadora" },
  armazem: { base: "/armazem", pastaDocumentos: "armazem/", regime: "simples", nome: "Armazém" },
};

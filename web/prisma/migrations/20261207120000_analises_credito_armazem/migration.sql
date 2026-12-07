-- Analise de Credito do Armazem (Armazens Gerais Nayme Ltda, CNPJ 01.984.305/0001-48).
-- Tabelas proprias, no mesmo formato de analises_credito e analises_credito_trimestre,
-- para os dados do armazem nunca se misturarem com os da Nayme Exportadora.
CREATE TABLE "analises_credito_armazem" (
    "id" TEXT NOT NULL,
    "competencia" DATE NOT NULL,
    "empresa" TEXT NOT NULL,
    "cnpj" TEXT NOT NULL,
    "dataBalanco" DATE NOT NULL,
    "dataBalancoAnterior" DATE,
    "dreTipo" TEXT NOT NULL,
    "dreInicio" DATE,
    "dreFim" DATE NOT NULL,
    "balanco" JSONB NOT NULL,
    "balancoAnterior" JSONB,
    "dre" JSONB NOT NULL,
    "origens" JSONB NOT NULL,
    "conferenciaPdf" JSONB NOT NULL,
    "observacoes" JSONB NOT NULL,
    "arquivos" TEXT[],
    "documentos" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "modeloIa" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "analises_credito_armazem_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "analises_credito_armazem_competencia_key" ON "analises_credito_armazem"("competencia");

CREATE TABLE "analises_credito_armazem_trimestre" (
    "id" TEXT NOT NULL,
    "trimestre" TEXT NOT NULL,
    "empresa" TEXT NOT NULL,
    "cnpj" TEXT NOT NULL,
    "dataBalanco" DATE NOT NULL,
    "dataBalancoAnterior" DATE,
    "dreTipo" TEXT NOT NULL,
    "dreInicio" DATE,
    "dreFim" DATE NOT NULL,
    "balanco" JSONB NOT NULL,
    "balancoAnterior" JSONB,
    "dre" JSONB NOT NULL,
    "origens" JSONB NOT NULL,
    "conferenciaPdf" JSONB NOT NULL,
    "observacoes" JSONB NOT NULL,
    "arquivos" TEXT[],
    "documentos" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "modeloIa" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "analises_credito_armazem_trimestre_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "analises_credito_armazem_trimestre_trimestre_key" ON "analises_credito_armazem_trimestre"("trimestre");

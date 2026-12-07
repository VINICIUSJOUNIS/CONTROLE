"use client";

import { useTransition } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { excluirAnaliseCredito, excluirAnaliseTrimestre } from "@/app/(dashboard)/credito/actions";
import type { Entidade } from "@/lib/credito/entidade";

export function ExcluirMes({
  id,
  rotulo,
  entidade = "nayme",
  trimestre = false,
}: {
  id: string;
  rotulo: string;
  entidade?: Entidade;
  trimestre?: boolean;
}) {
  const [pendente, iniciar] = useTransition();
  return (
    <Button
      variant="ghost"
      size="icon"
      disabled={pendente}
      title={`Excluir ${rotulo}`}
      onClick={() => {
        if (confirm(`Excluir a análise de ${rotulo}?`)) iniciar(() => (trimestre ? excluirAnaliseTrimestre(id, entidade) : excluirAnaliseCredito(id, entidade)));
      }}
    >
      <Trash2 size={14} className="text-danger" />
    </Button>
  );
}

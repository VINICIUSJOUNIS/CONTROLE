"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { removerDocumentos } from "@/lib/credito/documentos";
import { excluirRegistroMes, excluirRegistroTrimestre } from "@/lib/credito/dados";
import { ENTIDADE, ehEntidade, type Entidade } from "@/lib/credito/entidade";

export async function excluirAnaliseCredito(id: string, entidade: Entidade = "nayme") {
  if (!ehEntidade(entidade)) throw new Error("Empresa inválida.");
  const { documentos } = await excluirRegistroMes(id, entidade);
  await removerDocumentos(await createClient(), documentos);
  revalidatePath(ENTIDADE[entidade].base, "layout");
}

export async function excluirAnaliseTrimestre(id: string, entidade: Entidade = "nayme") {
  if (!ehEntidade(entidade)) throw new Error("Empresa inválida.");
  const { documentos } = await excluirRegistroTrimestre(id, entidade);
  await removerDocumentos(await createClient(), documentos);
  revalidatePath(ENTIDADE[entidade].base, "layout");
}

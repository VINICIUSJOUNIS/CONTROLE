// Leitura do Balanco Patrimonial e da DRE em PDF pela IA (Claude), devolvendo
// os valores ja reclassificados nos campos padronizados + as contas de origem.
import Anthropic from "@anthropic-ai/sdk";
import { CAMPOS_BALANCO, CAMPOS_DRE, ROTULO_GRUPO } from "./campos";
import { extracaoJsonSchema, extracaoSchema, normalizarRespostaIa, type Extracao } from "./extracao-schema";

export const MODELO_IA = "claude-opus-5-5";

// Chave de organizacao (sem workspace) exige o cabecalho anthropic-workspace-id;
// chave de workspace dispensa. Com ANTHROPIC_WORKSPACE_ID na Vercel usa so ele;
// sem a variavel tenta sem cabecalho e, se a API recusar, com o workspace antigo.
const WORKSPACE_PADRAO = "wrkspc_01EMEck1JehNq3HA2d1qT88Z";
const workspaces = (): (string | undefined)[] => {
  const env = process.env.ANTHROPIC_WORKSPACE_ID?.trim();
  return env ? [env] : [undefined, WORKSPACE_PADRAO];
};
// Recusa que pode ser so do cabecalho de workspace (vale tentar a proxima opcao).
const recusaDeWorkspace = (e: unknown) =>
  e instanceof Anthropic.AuthenticationError ||
  ((e instanceof Anthropic.BadRequestError || e instanceof Anthropic.PermissionDeniedError) && /workspace/i.test(e.message));

const listaCampos = () => {
  const balanco = CAMPOS_BALANCO.map((c) => `- ${c.chave} (${ROTULO_GRUPO[c.grupo]} / ${c.rotulo}): ${c.regra}`).join("\n");
  const dre = CAMPOS_DRE.map((c) => `- ${c.chave} (${c.rotulo}): ${c.regra}`).join("\n");
  return `CAMPOS DO BALANÇO:\n${balanco}\n\nCAMPOS DA DRE:\n${dre}`;
};

const SISTEMA = `Você é contador sênior e analista de crédito sênior de banco, especialista em exportadoras de café. Recebe o Balanço Patrimonial e a DRE de um mês em PDF (podem vir em um ou dois arquivos) e reclassifica todas as contas no plano padronizado abaixo, usado pelo sistema para calcular os indicadores de crédito.

${listaCampos()}

REGRAS:
1. Valores em reais (não em milhares), com sinal conforme a regra de cada campo. Leia "D"/"C" e parênteses do PDF: no ativo, saldo credor reduz; no passivo, saldo devedor reduz.
2. Cada conta do balanço entra em exatamente um campo. A soma dos campos do ativo (com a depreciação acumulada subtraída) deve igualar o total do ativo do PDF, e passivo + PL deve igualar o total do passivo do PDF. Se o PL ainda não tiver o resultado do exercício, não invente: o sistema trata a diferença.
3. "balanco", "balancoAnterior" e "dre" são listas de {campo, valor}: um item por campo diferente de zero (campo omitido vale 0). "balanco" é a coluna da data do balanço (saldo atual). Se o PDF trouxer a coluna do mês anterior (saldo anterior), preencha "balancoAnterior" com ela pelos mesmos critérios; senão null.
4. "dre" é a coluna do período do mês. Defina dreTipo: "mensal" se a coluna for só o mês, "acumulado" se for o acumulado do ano até a data. Confira pela variação de lucros acumulados no PL quando houver saldo anterior. Ignore colunas de períodos anteriores da DRE.
5. ACC/ACE é sempre dívida financeira (accAce). Variação cambial/monetária vai sempre em variacaoCambialLiquida, mesmo que a contabilidade a apresente dentro de custos ou receitas. IRPJ/CSLL a recolher vão em irCsRecolher, separados dos demais impostos.
6. Em "origens", para cada campo diferente de zero (balanço atual e DRE), liste as contas do PDF que o compõem com código de classificação, descrição e valor com o sinal usado no campo. Use a conta sintética mais agregada que componha o campo inteiro; detalhe contas analíticas só quando o campo usar parte de um grupo. A soma das contas deve dar o valor do campo.
7. Em "conferenciaPdf", copie do PDF o total do ativo, o total do passivo + PL, o total do ativo anterior (ou null) e o lucro líquido do período da DRE.
8. Em "observacoes", explique em português, de forma objetiva, cada reclassificação relevante que um analista de crédito precisa saber (sobregiro compensado em bancos, variação cambial reclassificada, contas redutoras atípicas, transações com partes relacionadas, ajustes de exercícios anteriores, depreciação não destacada etc.).
9. Datas no formato AAAA-MM-DD. Não invente valores: conta inexistente é 0.
10. Armazém geral: mercadorias de terceiros em depósito (estoque de terceiros) e a obrigação de mesmo valor com os depositantes (mercadorias armazenadas de clientes) não são ativo nem passivo da empresa. Deixe as duas fora dos campos, subtraia esse valor dos totais em "conferenciaPdf" e explique em "observacoes".
11. Empresa do Simples Nacional: o DAS (impostos sobre vendas e serviços) vai em deducoes e irCs é 0, pois o IRPJ e a CSLL estão dentro do DAS.`;

function motivoErro(e: unknown) {
  if (e instanceof Anthropic.AuthenticationError) return "Chave ANTHROPIC_API_KEY inválida - confira o valor na Vercel.";
  if (e instanceof Anthropic.PermissionDeniedError) return "A chave não tem permissão para usar este modelo.";
  if (e instanceof Anthropic.RateLimitError) return "Limite de uso da API atingido - aguarde um minuto e tente de novo.";
  const msg = e instanceof Error ? e.message : String(e);
  if (/credit balance/i.test(msg)) return "Sem créditos na conta da Anthropic - adicione créditos em console.anthropic.com > Billing.";
  return msg;
}

export class ErroExtracao extends Error {}

// Le PDFs com a IA e devolve o JSON no formato do schema (structured output).
export async function lerPdfsComIa(
  pdfs: { nome: string; base64: string }[],
  sistema: string,
  pedido: string,
  schema: object,
  signal?: AbortSignal
): Promise<unknown> {
  const chave = process.env.ANTHROPIC_API_KEY?.trim();
  if (!chave) throw new ErroExtracao("ANTHROPIC_API_KEY não configurada.");

  const content: Anthropic.ContentBlockParam[] = [
    ...pdfs.map(
      (p): Anthropic.ContentBlockParam => ({
        type: "document",
        title: p.nome,
        source: { type: "base64", media_type: "application/pdf", data: p.base64 },
      })
    ),
    { type: "text", text: pedido },
  ];

  // O SDK instalado (0.68) nao tipa output_config nem fallbacks; os campos vao
  // no corpo como estao. Structured output garante o JSON no formato do schema.
  const base = {
    model: MODELO_IA,
    max_tokens: 64000,
    system: sistema,
    messages: [{ role: "user", content }],
    output_config: { effort: "medium", format: { type: "json_schema", schema } },
  };

  const chamar = async (client: Anthropic): Promise<Anthropic.Message> => {
    try {
      // Fallback do servidor: se o modelo recusar, outro modelo refaz na mesma chamada.
      const stream = client.beta.messages.stream(
        { ...base, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" } as unknown as Anthropic.Beta.Messages.MessageCreateParamsStreaming,
        { signal }
      );
      return (await stream.finalMessage()) as unknown as Anthropic.Message;
    } catch (e) {
      if (!(e instanceof Anthropic.BadRequestError) || recusaDeWorkspace(e)) throw e;
      console.error("Analise de credito: refazendo sem fallback -", e.message);
      return client.messages.stream(base as unknown as Anthropic.MessageStreamParams, { signal }).finalMessage();
    }
  };

  let final: Anthropic.Message | undefined;
  let erro: unknown;
  for (const ws of workspaces()) {
    const client = new Anthropic({ apiKey: chave, defaultHeaders: ws ? { "anthropic-workspace-id": ws } : undefined });
    try {
      final = await chamar(client);
      break;
    } catch (e) {
      erro = e;
      if (!recusaDeWorkspace(e)) break;
      console.error(`Analise de credito: chave recusada ${ws ? `com workspace ${ws}` : "sem workspace"} -`, e instanceof Error ? e.message : e);
    }
  }
  if (!final) throw new ErroExtracao(motivoErro(erro));

  if (final.stop_reason === "refusal") throw new ErroExtracao("A IA recusou a leitura do documento.");
  if (final.stop_reason === "max_tokens") throw new ErroExtracao("A resposta da IA passou do limite de tamanho.");
  const texto = final.content.find((b): b is Anthropic.TextBlock => b.type === "text")?.text;
  if (!texto) throw new ErroExtracao("A IA não devolveu dados.");
  try {
    return JSON.parse(texto);
  } catch {
    throw new ErroExtracao("A resposta da IA não é um JSON válido.");
  }
}

// PDF do trimestre acumulado: mesmas regras, mas a DRE e a coluna dos tres meses
// do trimestre (nao do mes nem do ano) e o saldo anterior e o do fim do trimestre anterior.
const PEDIDO_TRIMESTRE = `Estes PDFs são do TRIMESTRE acumulado, não de um mês. Ajustes às regras:
- "dre" é a coluna do trimestre (os três meses somados). Use dreTipo "acumulado" e preencha dreInicio e dreFim com o período exato dessa coluna. Se o PDF só trouxer o acumulado do ano, use essa coluna e informe dreInicio = 1º de janeiro, e diga isso em "observacoes".
- "balanco" é a posição do fim do trimestre. "balancoAnterior" é a coluna de saldo anterior, se houver, com dataBalancoAnterior igual à data dessa coluna.`;

export async function extrairComIa(
  pdfs: { nome: string; base64: string }[],
  signal?: AbortSignal,
  periodo: "mes" | "trimestre" = "mes"
): Promise<Extracao> {
  const pedido = "Extraia e reclassifique o Balanço Patrimonial e a DRE destes PDFs conforme as regras.";
  const texto = periodo === "trimestre" ? `${pedido}\n\n${PEDIDO_TRIMESTRE}` : pedido;
  const json = await lerPdfsComIa(pdfs, SISTEMA, texto, extracaoJsonSchema, signal);
  const parsed = extracaoSchema.safeParse(normalizarRespostaIa(json));
  if (!parsed.success) throw new ErroExtracao(`Resposta da IA fora do formato: ${parsed.error.issues[0]?.message ?? ""}`);
  return parsed.data as Extracao;
}

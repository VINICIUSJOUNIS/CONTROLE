// Gera a carta de transferência de ordem em Word (.docx) no papel timbrado
// da Nayme: cabeçalho e rodapé são as mesmas imagens usadas na impressão,
// ancoradas na borda da página (sangria total), e o corpo fica editável.
import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HorizontalPositionRelativeFrom,
  ImageRun,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  VerticalPositionAlign,
  VerticalPositionRelativeFrom,
  WidthType,
  convertMillimetersToTwip,
} from "docx";

export type CartaTransferenciaDados = {
  cidade: string;
  dataExtenso: string;
  tipo: "PARCIAL" | "TOTAL";
  numeroOrdem: string;
  simbolo: string;
  valorFormatado: string;
  valorExtenso: string;
  bancoDestino: string;
  instrucoes: string;
  descontaTarifa: "SIM" | "NAO";
  valorTarifaFormatado: string;
  observacoes: string;
};

// A4 a 96 dpi (unidade de tamanho do ImageRun = pixel).
const PAGINA_PX = 793.7;
const CABECALHO = { w: 1809, h: 330 };
const RODAPE = { w: 1962, h: 441 };
const FONTE = "Calibri";
const COR_TEXTO = "1C2B36";

function txt(text: string, bold = false) {
  return new TextRun({ text, bold, font: FONTE, size: 23, color: COR_TEXTO });
}

function paragrafo(children: TextRun[], after = 240) {
  return new Paragraph({ children, alignment: AlignmentType.JUSTIFIED, spacing: { after, line: 300 } });
}

function imagemSangria(data: ArrayBuffer | Uint8Array, dim: { w: number; h: number }, posicao: "topo" | "base") {
  return new ImageRun({
    type: "png",
    data,
    transformation: { width: PAGINA_PX, height: (PAGINA_PX * dim.h) / dim.w },
    floating: {
      horizontalPosition: { relative: HorizontalPositionRelativeFrom.PAGE, offset: 0 },
      verticalPosition:
        posicao === "topo"
          ? { relative: VerticalPositionRelativeFrom.PAGE, offset: 0 }
          : { relative: VerticalPositionRelativeFrom.PAGE, align: VerticalPositionAlign.BOTTOM },
      behindDocument: true,
      allowOverlap: true,
    },
  });
}

export async function gerarCartaTransferenciaDocx(
  d: CartaTransferenciaDados,
  imagens: { cabecalho: ArrayBuffer | Uint8Array; rodape: ArrayBuffer | Uint8Array },
): Promise<Blob> {
  const corpo: (Paragraph | Table)[] = [];

  corpo.push(paragrafo([txt(`${d.cidade || "Manhuaçu"}, ${d.dataExtenso}`)], 360));

  const extenso = d.valorExtenso ? ` (${d.valorExtenso})` : "";
  corpo.push(
    paragrafo(
      [
        txt(`Solicitamos a transferência ${d.tipo === "PARCIAL" ? "parcial" : "total"} da ordem de pagamento recebida do exterior nº `),
        txt(d.numeroOrdem || "____________", true),
        txt(` no valor de ${d.simbolo} `),
        txt(d.valorFormatado, true),
        txt(`${extenso} para o `),
        txt(d.bancoDestino || "____________", true),
        txt(" conforme canal bancário abaixo:"),
      ],
      360,
    ),
  );

  if (d.instrucoes.trim()) {
    // Canal bancário colado literalmente: uma linha do Word por linha do texto,
    // em fonte monoespaçada, dentro de um quadro levemente sombreado.
    const linhas = d.instrucoes.replace(/\r/g, "").split("\n");
    const borda = { style: BorderStyle.SINGLE, size: 4, color: "A9CFD1" };
    corpo.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: { top: borda, bottom: borda, left: borda, right: borda, insideHorizontal: borda, insideVertical: borda },
        rows: [
          new TableRow({
            children: [
              new TableCell({
                shading: { type: ShadingType.CLEAR, fill: "EEF6F6", color: "auto" },
                margins: { top: 140, bottom: 140, left: 200, right: 200 },
                children: linhas.map(
                  (l) =>
                    new Paragraph({
                      spacing: { after: 0, line: 260 },
                      children: [new TextRun({ text: l, font: "Consolas", size: 19, color: COR_TEXTO })],
                    }),
                ),
              }),
            ],
          }),
        ],
      }),
    );
    corpo.push(new Paragraph({ spacing: { after: 240 }, children: [] }));
  }

  if (d.descontaTarifa === "SIM") {
    corpo.push(
      paragrafo([
        txt(
          `Favor descontar a ordem do banqueiro em conta corrente no valor de ${d.simbolo} ${d.valorTarifaFormatado}, não desconta na transferência desta ordem.`,
        ),
      ]),
    );
  }

  if (d.observacoes.trim()) corpo.push(paragrafo([txt(d.observacoes)]));

  // Linha de assinatura
  corpo.push(new Paragraph({ spacing: { before: 1400, after: 0 }, children: [] }));
  corpo.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      indent: { left: convertMillimetersToTwip(30), right: convertMillimetersToTwip(30) },
      border: { top: { style: BorderStyle.SINGLE, size: 6, color: COR_TEXTO, space: 6 } },
      children: [new TextRun({ text: "Assinatura autorizada", font: FONTE, size: 18, color: COR_TEXTO })],
    }),
  );

  const doc = new Document({
    creator: "Nayme Comércio e Exportação de Café",
    title: `Transferência de ordem ${d.numeroOrdem}`.trim(),
    sections: [
      {
        properties: {
          page: {
            size: { width: convertMillimetersToTwip(210), height: convertMillimetersToTwip(297) },
            // Cabeçalho ~38,6 mm e rodapé ~47,7 mm de altura: margens livram as imagens.
            margin: {
              top: convertMillimetersToTwip(48),
              bottom: convertMillimetersToTwip(55),
              left: convertMillimetersToTwip(25),
              right: convertMillimetersToTwip(25),
              header: 0,
              footer: 0,
            },
          },
        },
        headers: { default: new Header({ children: [new Paragraph({ children: [imagemSangria(imagens.cabecalho, CABECALHO, "topo")] })] }) },
        footers: { default: new Footer({ children: [new Paragraph({ children: [imagemSangria(imagens.rodape, RODAPE, "base")] })] }) },
        children: corpo,
      },
    ],
  });

  return Packer.toBlob(doc);
}

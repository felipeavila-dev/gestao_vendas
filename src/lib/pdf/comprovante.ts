import autoTable from "jspdf-autotable";

import { calcularVenda } from "@/lib/calculos/venda";
import { formatarData, rotuloPagamento } from "@/lib/formatos";
import type { Empresa, Venda } from "@/types";
import { CORES, criarDocumento, escreverCabecalho, fimDaTabela, limparTexto, moedaPdf, paraArquivo } from "./base";

/** Vai para o cliente: nunca incluir custo, taxa da maquininha ou lucro. */
export async function montarComprovante(venda: Venda, empresa: Empresa) {
  if (venda.status === "cancelada") throw new Error("Venda cancelada não tem comprovante.");
  const margem = 12;
  const doc = criarDocumento("a5", `Comprovante da venda nº ${venda.numero}`, empresa);
  const direita = doc.internal.pageSize.getWidth() - margem;
  const limite = doc.internal.pageSize.getHeight() - margem;
  let y = await escreverCabecalho(doc, empresa, margem);

  doc.setFont("helvetica", "bold").setFontSize(12).setTextColor(...CORES.texto);
  doc.text(`Comprovante de venda nº ${venda.numero}`, margem, y);
  doc.setFont("helvetica", "normal").setFontSize(9.5);
  const dados = [
    `Data: ${formatarData(venda.data)}`,
    `Forma de pagamento: ${rotuloPagamento(venda.formaPagamento)}`,
    ...(venda.cliente ? [`Cliente: ${limparTexto(venda.cliente)}`] : []),
  ].flatMap((linha) => doc.splitTextToSize(linha, direita - margem) as string[]);
  doc.text(dados, margem, y + 6, { lineHeightFactor: 1.45 });
  y += 6 + dados.length * 4.9;

  autoTable(doc, {
    startY: y + 1,
    margin: margem,
    theme: "plain",
    head: [["Item", "Qtd.", "Unitário", "Total"]],
    body: venda.itens.map((i) => [
      limparTexto(i.descricao ? `${i.nome}\n${i.descricao}` : i.nome),
      i.quantidade,
      moedaPdf(i.precoVendaCentavos),
      moedaPdf(i.precoVendaCentavos * i.quantidade),
    ]),
    styles: { font: "helvetica", fontSize: 9, textColor: CORES.texto, lineColor: CORES.linha, lineWidth: { bottom: 0.2 } },
    headStyles: { fillColor: CORES.fundo },
    columnStyles: {
      1: { halign: "right", cellWidth: 13 },
      2: { halign: "right", cellWidth: 29 },
      3: { halign: "right", cellWidth: 29 },
    },
    didParseCell: ({ section, column, cell }) => {
      if (section === "head" && column.index > 0) cell.styles.halign = "right";
      if (column.index > 0) cell.styles.overflow = "visible";
    },
  });
  y = fimDaTabela(doc) + 7;
  if (y + 26 > limite) {
    doc.addPage();
    y = margem + 5;
  }

  const { subtotal, desconto, total } = calcularVenda(venda);
  const linha = (rotulo: string, valor: string) => {
    doc.text(rotulo, direita - 60, y);
    doc.text(valor, direita, y, { align: "right" });
    y += 5.5;
  };
  doc.setFontSize(9.5).setTextColor(...CORES.suave);
  if (desconto) {
    linha("Subtotal", moedaPdf(subtotal));
    linha("Desconto", `- ${moedaPdf(desconto)}`);
  }
  y += 1;
  doc.setFont("helvetica", "bold").setFontSize(12).setTextColor(...CORES.texto);
  linha("Total", moedaPdf(total));

  doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(...CORES.suave);
  doc.text("Este comprovante não substitui a nota fiscal.", margem, limite);
  return doc;
}

export const gerarComprovante = async (venda: Venda, empresa: Empresa) =>
  paraArquivo(await montarComprovante(venda, empresa), `comprovante-venda-${venda.numero}.pdf`);

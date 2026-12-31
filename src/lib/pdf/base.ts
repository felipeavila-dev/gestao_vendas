import { jsPDF } from "jspdf";

import { formatarCnpj, formatarMoeda } from "@/lib/formatos";
import type { Empresa } from "@/types";

export const CORES = {
  texto: [25, 28, 34],
  suave: [93, 100, 112],
  linha: [220, 222, 226],
  fundo: [244, 245, 247],
  vendas: [37, 125, 224],
  despesas: [244, 114, 48],
} satisfies Record<string, [number, number, number]>;

/** As fontes padrão do PDF só têm caracteres latinos; remove emojis e semelhantes. */
export const limparTexto = (texto: string) =>
  texto
    .normalize("NFC")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—−]/g, "-")
    .replace(/[^\n\x20-\x7e\u00a0-\u00ff]/g, "")
    .trim();

/** Usa espaço comum: o jsPDF mede errado o espaço inseparável e desalinha a coluna. */
export const moedaPdf = (centavos: number) => formatarMoeda(centavos).replace(/\u00a0/g, " ");

/** O jsPDF não lê WebP em todos os casos, então o logotipo vira PNG. */
async function lerLogotipo(src: string) {
  const imagem = new Image();
  // Necessário para desenhar no canvas uma imagem vinda do Storage.
  imagem.crossOrigin = "anonymous";
  imagem.src = src;
  await imagem.decode();
  const tela = document.createElement("canvas");
  tela.width = imagem.naturalWidth;
  tela.height = imagem.naturalHeight;
  tela.getContext("2d")!.drawImage(imagem, 0, 0);
  return { png: tela.toDataURL("image/png"), proporcao: tela.width / tela.height };
}

export function criarDocumento(formato: "a4" | "a5", titulo: string, empresa: Empresa) {
  const doc = new jsPDF({ format: formato, unit: "mm" });
  doc.setProperties({ title: limparTexto(titulo), author: limparTexto(empresa.nome) });
  doc.setLanguage("pt-BR");
  return doc;
}

/** Escreve logotipo e dados da empresa; devolve a posição vertical seguinte. */
export async function escreverCabecalho(doc: jsPDF, empresa: Empresa, margem: number) {
  const direita = doc.internal.pageSize.getWidth() - margem;
  let x = margem;
  if (empresa.logotipo) {
    const { png, proporcao } = await lerLogotipo(empresa.logotipo);
    const largura = Math.min(36, 16 * proporcao);
    const altura = largura / proporcao;
    doc.addImage(png, "PNG", margem, margem + (16 - altura) / 2, largura, altura);
    x += largura + 4;
  }
  doc.setFont("helvetica", "bold").setFontSize(13).setTextColor(...CORES.texto);
  const nome = (doc.splitTextToSize(limparTexto(empresa.nome), direita - x) as string[]).slice(0, 2);
  doc.text(nome, x, margem + 5);
  const y = margem + 5 + (nome.length - 1) * 5.5;
  doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(...CORES.suave);
  doc.text(`CNPJ ${formatarCnpj(empresa.cnpj)}`, x, y + 5);
  doc.text(limparTexto(empresa.email), x, y + 9.5);
  const fim = Math.max(margem + 19, y + 13);
  doc.setDrawColor(...CORES.linha).line(margem, fim, direita, fim);
  return fim + 8;
}

export const fimDaTabela = (doc: jsPDF) =>
  (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;

export const paraArquivo = (doc: jsPDF, nome: string) =>
  new File([doc.output("blob")], nome, { type: "application/pdf" });

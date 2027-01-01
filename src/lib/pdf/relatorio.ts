import type { jsPDF } from "jspdf";
import autoTable, { type UserOptions } from "jspdf-autotable";

import type { PontoSerie, Relatorio } from "@/lib/calculos/relatorio";
import type { Periodo } from "@/lib/datas";
import { formatarData, formatarMoedaCompacta, rotuloPagamento } from "@/lib/formatos";
import type { Empresa, FormaPagamento } from "@/types";
import {
  CORES,
  criarDocumento,
  escreverCabecalho,
  fimDaTabela,
  limparTexto,
  moedaPdf,
  paraArquivo,
} from "./base";

export type TipoRelatorio = "completo" | "vendas" | "despesas";
export interface OpcoesRelatorio {
  tipo: TipoRelatorio;
  relatorio: Relatorio;
  periodo: Periodo;
  empresa: Empresa;
  categoria?: string;
  formaPagamento?: FormaPagamento;
  /** Preenchido quando o relatório tem só as vendas de uma pessoa. */
  vendedor?: string;
  /** Falso para funcionários. */
  mostrarLucro: boolean;
}

const MARGEM = 14;
const TITULOS: Record<TipoRelatorio, string> = {
  completo: "Relatório completo",
  vendas: "Relatório de vendas",
  despesas: "Relatório de despesas",
};
const textoPeriodo = ({ inicio, fim }: Periodo) =>
  inicio === fim ? formatarData(inicio) : `${formatarData(inicio)} a ${formatarData(fim)}`;

export async function montarRelatorioPdf(opcoes: OpcoesRelatorio) {
  const { tipo, relatorio: r, periodo, empresa, categoria, formaPagamento, vendedor, mostrarLucro } = opcoes;
  const comVendas = tipo !== "despesas";
  const comDespesas = tipo !== "vendas";
  const doc = criarDocumento("a4", `${TITULOS[tipo]} - ${textoPeriodo(periodo)}`, empresa);
  const largura = doc.internal.pageSize.getWidth() - MARGEM * 2;
  const limite = doc.internal.pageSize.getHeight() - MARGEM - 6;
  let y = await escreverCabecalho(doc, empresa, MARGEM);

  doc
    .setFont("helvetica", "bold")
    .setFontSize(15)
    .setTextColor(...CORES.texto);
  doc.text(TITULOS[tipo], MARGEM, y);
  doc
    .setFont("helvetica", "normal")
    .setFontSize(9.5)
    .setTextColor(...CORES.suave);
  const linhas = [`Período: ${textoPeriodo(periodo)}`];
  if (vendedor) linhas.push(`Vendedor: ${limparTexto(vendedor)}`);
  if (comVendas) {
    linhas.push(
      `Categoria: ${limparTexto(categoria ?? "Todas")}   |   Forma de pagamento: ${
        formaPagamento ? rotuloPagamento(formaPagamento) : "Todas"
      }`,
    );
  }
  if (tipo === "completo" && r.filtroDeVendaAtivo) {
    linhas.push(
      "Os filtros valem só para as vendas. O lucro é o das vendas filtradas, sem descontar as despesas.",
    );
  }
  if (comVendas && mostrarLucro && r.custosPendentes) {
    linhas.push(`Vendas com custo pendente, fora do lucro: ${r.custosPendentes}`);
  }
  const quebradas = linhas.flatMap((l) => doc.splitTextToSize(l, largura) as string[]);
  doc.text(quebradas, MARGEM, y + 6, { lineHeightFactor: 1.4 });
  y += 6 + quebradas.length * 4.7 + 2;

  const lucro = tipo === "completo" ? r.resultado : r.lucroVendas;
  const indicadores: [string, string][] = [
    ...(comVendas
      ? ([
          ["Quantidade de vendas", String(r.quantidadeVendas)],
          ["Total de vendas", moedaPdf(r.totalVendas)],
        ] as [string, string][])
      : []),
    ...(tipo === "completo"
      ? ([["Total de compras", moedaPdf(r.totalCompras)]] as [string, string][])
      : []),
    ...(comDespesas ? ([["Total de despesas", moedaPdf(r.totalDespesas)]] as [string, string][]) : []),
    ...((comVendas
      ? mostrarLucro
        ? [
            [
              `${lucro < 0 ? "Prejuízo" : "Lucro"} ${tipo === "completo" && !r.filtroDeVendaAtivo ? "do período" : "das vendas"}`,
              moedaPdf(lucro),
            ],
          ]
        : []
      : [["Quantidade de despesas", String(r.despesas.length)]]) as [string, string][]),
  ];
  if (tipo === "completo" && mostrarLucro && r.saldo !== null) {
    indicadores.push(["Saldo do período", moedaPdf(r.saldo)]);
  }
  // O relatório completo tem indicadores demais para uma linha só.
  const porLinha = tipo === "completo" ? 3 : indicadores.length;
  const caixa = (largura - 4 * (porLinha - 1)) / porLinha;
  indicadores.forEach(([rotulo, valor], i) => {
    if (i && i % porLinha === 0) y += 21;
    const x = MARGEM + (i % porLinha) * (caixa + 4);
    doc.setFillColor(...CORES.fundo).roundedRect(x, y, caixa, 17, 2, 2, "F");
    doc
      .setFont("helvetica", "normal")
      .setFontSize(8.5)
      .setTextColor(...CORES.suave)
      .text(rotulo, x + 3, y + 6);
    doc
      .setFont("helvetica", "bold")
      .setFontSize(12)
      .setTextColor(...CORES.texto)
      .text(valor, x + 3, y + 13);
  });
  y += 26;

  const series = (["vendas", "despesas"] as const).filter((s) => (s === "vendas" ? comVendas : comDespesas));
  if (r.serie.some((p) => series.some((s) => p[s] > 0)))
    y = desenharGrafico(doc, r.serie, series, y, largura);

  const titulo = (texto: string, vazio: boolean) => {
    if (y + 26 > limite) {
      doc.addPage();
      y = MARGEM + 4;
    }
    doc
      .setFont("helvetica", "bold")
      .setFontSize(11)
      .setTextColor(...CORES.texto)
      .text(texto, MARGEM, y);
    if (vazio) {
      doc
        .setFont("helvetica", "normal")
        .setFontSize(9)
        .setTextColor(...CORES.suave);
      doc.text("Nenhum registro neste período.", MARGEM, y + 6);
      y += 16;
    }
  };
  const tabela = (head: string[], body: string[][], direita: number[], extra?: UserOptions) => {
    autoTable(doc, {
      startY: y + 3,
      margin: { left: MARGEM, right: MARGEM, top: MARGEM, bottom: MARGEM + 6 },
      theme: "plain",
      rowPageBreak: "avoid",
      head: [head],
      body,
      styles: {
        font: "helvetica",
        fontSize: 8.5,
        textColor: CORES.texto,
        lineColor: CORES.linha,
        lineWidth: { bottom: 0.2 },
      },
      headStyles: { fillColor: CORES.fundo },
      didParseCell: ({ column, cell }) => {
        if (direita.includes(column.index)) cell.styles.halign = "right";
      },
      ...extra,
    });
    y = fimDaTabela(doc) + 11;
  };

  if (comVendas) {
    if (r.porForma.length) {
      titulo("Vendas por forma de pagamento", false);
      tabela(
        ["Forma de pagamento", "Total"],
        r.porForma.map((f) => [rotuloPagamento(f.forma), moedaPdf(f.total)]),
        [1],
      );
    }
    titulo("Vendas do período", !r.linhas.length);
    if (r.linhas.length) {
      tabela(
        ["Data", "Nº", "Itens", "Cliente", "Pagamento", "Total", mostrarLucro ? "Lucro" : "Situação"],
        r.linhas.map(({ venda: v, valores }) => [
          formatarData(v.data),
          String(v.numero),
          limparTexto(v.itens.map((i) => `${i.quantidade}x ${i.nome}`).join("\n")),
          limparTexto(v.cliente ?? "") || "-",
          rotuloPagamento(v.formaPagamento),
          moedaPdf(valores.total),
          v.status === "cancelada"
            ? "Cancelada"
            : !mostrarLucro
              ? "Concluída"
              : valores.lucro === null
                ? "Pendente"
                : moedaPdf(valores.lucro),
        ]),
        [5, 6],
        {
          columnStyles: {
            0: { cellWidth: 20 },
            1: { cellWidth: 10 },
            4: { cellWidth: 21 },
            5: { cellWidth: 26 },
            6: { cellWidth: 25 },
          },
        },
      );
      if (r.linhas.some((l) => l.venda.status === "cancelada")) {
        doc
          .setFont("helvetica", "normal")
          .setFontSize(8)
          .setTextColor(...CORES.suave);
        doc.text("Vendas canceladas não entram nos totais.", MARGEM, y - 6);
        y += 4;
      }
    }
  }
  if (tipo === "completo") {
    titulo("Compras do período", !r.compras.length);
    if (r.compras.length) {
      tabela(
        ["Data", "Produto", "Origem", "Qtd.", "Custo unitário", "Total"],
        r.compras.map((c) => [
          formatarData(c.data),
          limparTexto(c.nome),
          c.manual ? "Item manual" : "Estoque",
          String(c.quantidade),
          moedaPdf(c.custoUnitarioCentavos),
          moedaPdf(c.valorCentavos),
        ]),
        [3, 4, 5],
        {
          columnStyles: {
            0: { cellWidth: 20 },
            2: { cellWidth: 24 },
            3: { cellWidth: 14 },
            4: { cellWidth: 28 },
            5: { cellWidth: 28 },
          },
        },
      );
    }
  }
  if (comDespesas) {
    titulo("Despesas do período", !r.despesas.length);
    if (r.despesas.length) {
      tabela(
        ["Data", "Nome", "Descrição", "Valor"],
        r.despesas.map((d) => [
          formatarData(d.data),
          limparTexto(d.nome),
          limparTexto(d.descricao),
          moedaPdf(d.valorCentavos),
        ]),
        [3],
        { columnStyles: { 0: { cellWidth: 20 }, 3: { cellWidth: 28 } } },
      );
    }
  }

  const paginas = doc.getNumberOfPages();
  const geradoEm = new Date().toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    dateStyle: "short",
    timeStyle: "short",
  });
  for (let p = 1; p <= paginas; p++) {
    doc
      .setPage(p)
      .setFont("helvetica", "normal")
      .setFontSize(8)
      .setTextColor(...CORES.suave);
    const base = doc.internal.pageSize.getHeight() - MARGEM + 4;
    doc.text(`Gerado em ${geradoEm}`, MARGEM, base);
    doc.text(`Página ${p} de ${paginas}`, MARGEM + largura, base, { align: "right" });
  }
  return doc;
}

function desenharGrafico(
  doc: jsPDF,
  serie: PontoSerie[],
  series: ("vendas" | "despesas")[],
  y: number,
  largura: number,
) {
  const nomes = { vendas: "Vendas", despesas: "Despesas" };
  doc
    .setFont("helvetica", "bold")
    .setFontSize(11)
    .setTextColor(...CORES.texto);
  doc.text(series.map((s, i) => (i ? nomes[s].toLowerCase() : nomes[s])).join(" e "), MARGEM, y);
  doc.setFont("helvetica", "normal").setFontSize(8);
  if (series.length > 1) {
    series.forEach((s, i) => {
      const x = MARGEM + largura - 42 + i * 21;
      doc.setFillColor(...CORES[s]).rect(x, y - 2.4, 2.6, 2.6, "F");
      doc.setTextColor(...CORES.suave).text(nomes[s], x + 4, y);
    });
  }

  const topo = y + 6;
  const altura = 42;
  const base = topo + altura;
  const esquerda = MARGEM + 16;
  const maior = Math.max(...serie.flatMap((p) => series.map((s) => p[s])));
  // Passo "redondo" (1, 2, 2,5 ou 5 × 10ⁿ) para no máximo cinco divisões.
  const potencia = 10 ** Math.floor(Math.log10(maior / 4));
  const passo = [1, 2, 2.5, 5, 10].map((m) => m * potencia).find((v) => maior / v <= 4)!;
  const divisoes = Math.ceil(maior / passo);
  doc
    .setLineWidth(0.2)
    .setDrawColor(...CORES.linha)
    .setTextColor(...CORES.suave);
  for (let i = 0; i <= divisoes; i++) {
    const py = base - (altura * i) / divisoes;
    doc.line(esquerda, py, MARGEM + largura, py);
    doc.text(limparTexto(formatarMoedaCompacta(passo * i)), esquerda - 2, py + 1, { align: "right" });
  }

  const faixa = (MARGEM + largura - esquerda) / serie.length;
  const barra = Math.min(7, (faixa * 0.7) / series.length);
  const saltar = Math.ceil(20 / faixa);
  serie.forEach((p, i) => {
    const centro = esquerda + faixa * (i + 0.5);
    series.forEach((s, j) => {
      const h = (altura * p[s]) / (passo * divisoes);
      const x = centro + (j - series.length / 2) * barra;
      if (h > 0) doc.setFillColor(...CORES[s]).rect(x + 0.2, base - h, barra - 0.4, h, "F");
    });
    if (i % saltar === 0) doc.text(limparTexto(p.rotulo), centro, base + 4.5, { align: "center" });
  });
  return base + 15;
}

export const gerarRelatorioPdf = async (opcoes: OpcoesRelatorio) =>
  paraArquivo(
    await montarRelatorioPdf(opcoes),
    `relatorio-${opcoes.tipo}-${opcoes.periodo.inicio}-a-${opcoes.periodo.fim}.pdf`,
  );

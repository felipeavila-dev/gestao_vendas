import { differenceInCalendarDays, format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";

import { dentroDoPeriodo, somarDias, type Periodo } from "@/lib/datas";
import type { Despesa, FormaPagamento, Venda } from "@/types";
import { calcularParteDaVenda, calcularVenda, type ValoresVenda } from "./venda";

export interface LinhaVenda {
  venda: Venda;
  valores: ValoresVenda;
}
export interface PontoSerie {
  rotulo: string;
  vendas: number;
  despesas: number;
}
export interface Relatorio {
  /** Inclui as canceladas, que não entram em nenhum total. */
  linhas: LinhaVenda[];
  despesas: Despesa[];
  quantidadeVendas: number;
  totalVendas: number;
  totalDespesas: number;
  /** Não inclui as vendas com custo pendente. */
  lucroVendas: number;
  custosPendentes: number;
  /** Lucro das vendas menos despesas; com filtro de venda ativo, só o lucro das vendas. */
  resultado: number;
  filtroDeVendaAtivo: boolean;
  porForma: { forma: FormaPagamento; total: number }[];
  serie: PontoSerie[];
}

interface Entrada {
  vendas: Venda[];
  despesas: Despesa[];
  periodo: Periodo;
  categoriaId?: string;
  formaPagamento?: FormaPagamento;
}

export function montarRelatorio({
  vendas,
  despesas,
  periodo,
  categoriaId,
  formaPagamento,
}: Entrada): Relatorio {
  const linhas = vendas
    .filter((v) => dentroDoPeriodo(v.data, periodo))
    .filter((v) => !formaPagamento || v.formaPagamento === formaPagamento)
    .filter((v) => !categoriaId || v.itens.some((i) => i.categoriaId === categoriaId))
    .map((venda) => ({
      venda,
      valores: categoriaId
        ? calcularParteDaVenda(venda, (i) => i.categoriaId === categoriaId)
        : calcularVenda(venda),
    }))
    .sort((a, b) => b.venda.data.localeCompare(a.venda.data) || b.venda.numero - a.venda.numero);
  const despesasDoPeriodo = despesas
    .filter((d) => dentroDoPeriodo(d.data, periodo))
    .sort((a, b) => b.data.localeCompare(a.data));

  const validas = linhas.filter((l) => l.venda.status === "concluida");
  const totalVendas = validas.reduce((t, l) => t + l.valores.total, 0);
  const lucroVendas = validas.reduce((t, l) => t + (l.valores.lucro ?? 0), 0);
  const totalDespesas = despesasDoPeriodo.reduce((t, d) => t + d.valorCentavos, 0);
  const filtroDeVendaAtivo = Boolean(categoriaId || formaPagamento);

  const formas = new Map<FormaPagamento, number>();
  for (const { venda, valores } of validas) {
    formas.set(venda.formaPagamento, (formas.get(venda.formaPagamento) ?? 0) + valores.total);
  }

  return {
    linhas,
    despesas: despesasDoPeriodo,
    quantidadeVendas: validas.length,
    totalVendas,
    totalDespesas,
    lucroVendas,
    custosPendentes: validas.filter((l) => l.valores.lucro === null).length,
    resultado: filtroDeVendaAtivo ? lucroVendas : lucroVendas - totalDespesas,
    filtroDeVendaAtivo,
    porForma: [...formas]
      .map(([forma, total]) => ({ forma, total }))
      .sort((a, b) => b.total - a.total),
    serie: montarSerie(validas, despesasDoPeriodo, periodo),
  };
}

/** Agrupa por dia (até 10 dias), por semana (até 92 dias) ou por mês. */
export function montarSerie(
  linhas: LinhaVenda[],
  despesas: Despesa[],
  { inicio, fim }: Periodo,
): PontoSerie[] {
  const dias = differenceInCalendarDays(parseISO(fim), parseISO(inicio)) + 1;
  const grupos: (Periodo & { rotulo: string })[] = [];

  for (let de = inicio; de <= fim; ) {
    let ate: string;
    let rotulo: string;
    if (dias <= 10) {
      ate = de;
      rotulo = format(parseISO(de), "dd/MM");
    } else if (dias <= 92) {
      ate = somarDias(de, 6);
      if (ate > fim) ate = fim;
      const mesmoMes = de.slice(0, 7) === ate.slice(0, 7);
      rotulo =
        de === ate
          ? format(parseISO(de), "dd/MM")
          : `${format(parseISO(de), mesmoMes ? "dd" : "dd/MM")}–${format(parseISO(ate), "dd/MM")}`;
    } else {
      const d = parseISO(de);
      ate = format(new Date(d.getFullYear(), d.getMonth() + 1, 0), "yyyy-MM-dd");
      if (ate > fim) ate = fim;
      rotulo = format(d, "MMM/yy", { locale: ptBR });
    }
    grupos.push({ inicio: de, fim: ate, rotulo });
    de = somarDias(ate, 1);
  }

  return grupos.map((g) => ({
    rotulo: g.rotulo,
    vendas: linhas
      .filter((l) => dentroDoPeriodo(l.venda.data, g))
      .reduce((t, l) => t + l.valores.total, 0),
    despesas: despesas
      .filter((d) => dentroDoPeriodo(d.data, g))
      .reduce((t, d) => t + d.valorCentavos, 0),
  }));
}

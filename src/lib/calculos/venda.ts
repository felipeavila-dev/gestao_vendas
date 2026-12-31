import type { FormaPagamento, ItemVenda, Venda } from "@/types";

type ItemCalculo = Pick<
  ItemVenda,
  "precoCompraCentavos" | "precoVendaCentavos" | "quantidade"
>;
type VendaCalculo = Pick<
  Venda,
  "descontoCentavos" | "formaPagamento" | "taxaRepassada" | "taxaCentesimos"
> & { itens: ItemCalculo[] };

export interface ValoresVenda {
  subtotal: number;
  desconto: number;
  total: number;
  custo: number;
  taxa: number;
  lucro: number;
  /** Percentual sobre o custo; null quando o custo é zero. */
  lucroPercentual: number | null;
}

export const usaMaquininha = (forma: FormaPagamento) =>
  forma === "debito" || forma === "credito";

export const percentualLucro = (lucro: number, custo: number) =>
  custo === 0 ? null : (lucro / custo) * 100;

const soma = (valores: number[]) => valores.reduce((a, b) => a + b, 0);
const subtotalItem = (i: ItemCalculo) => i.precoVendaCentavos * i.quantidade;
const custoItem = (i: ItemCalculo) => i.precoCompraCentavos * i.quantidade;

export function calcularVenda(venda: VendaCalculo): ValoresVenda {
  const subtotal = soma(venda.itens.map(subtotalItem));
  const desconto = venda.descontoCentavos;
  const total = subtotal - desconto;
  const custo = soma(venda.itens.map(custoItem));
  const cobraTaxa = usaMaquininha(venda.formaPagamento) && !venda.taxaRepassada;
  const taxa = cobraTaxa ? Math.round((total * venda.taxaCentesimos) / 10_000) : 0;
  const lucro = total - custo - taxa;
  return {
    subtotal,
    desconto,
    total,
    custo,
    taxa,
    lucro,
    lucroPercentual: percentualLucro(lucro, custo),
  };
}

/** Divide um total inteiro na proporção dos pesos; a soma das partes é sempre o total. */
export function ratear(total: number, pesos: number[]): number[] {
  const somaPesos = soma(pesos);
  if (somaPesos === 0) return pesos.map((_, i) => (i === 0 ? total : 0));
  const exatos = pesos.map((p) => (total * p) / somaPesos);
  const partes = exatos.map(Math.floor);
  const sobra = total - soma(partes);
  exatos
    .map((valor, i) => ({ i, resto: valor - partes[i] }))
    .sort((a, b) => b.resto - a.resto || a.i - b.i)
    .slice(0, sobra)
    .forEach(({ i }) => partes[i]++);
  return partes;
}

/** Valores apenas dos itens selecionados, com desconto e taxa rateados. */
export function calcularParteDaVenda<I extends ItemCalculo>(
  venda: Omit<VendaCalculo, "itens"> & { itens: I[] },
  seleciona: (item: I) => boolean,
): ValoresVenda {
  const inteira = calcularVenda(venda);
  const pesos = venda.itens.map(subtotalItem);
  const descontos = ratear(inteira.desconto, pesos);
  const taxas = ratear(inteira.taxa, pesos);
  const indices = venda.itens.flatMap((item, i) => (seleciona(item) ? [i] : []));

  const subtotal = soma(indices.map((i) => pesos[i]));
  const desconto = soma(indices.map((i) => descontos[i]));
  const taxa = soma(indices.map((i) => taxas[i]));
  const custo = soma(indices.map((i) => custoItem(venda.itens[i])));
  const total = subtotal - desconto;
  const lucro = total - custo - taxa;
  return {
    subtotal,
    desconto,
    total,
    custo,
    taxa,
    lucro,
    lucroPercentual: percentualLucro(lucro, custo),
  };
}

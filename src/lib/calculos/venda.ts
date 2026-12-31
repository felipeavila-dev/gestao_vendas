import type { FormaPagamento, ItemVenda, Venda } from "@/types";

type ItemCalculo = Pick<ItemVenda, "precoCompraCentavos" | "precoVendaCentavos" | "quantidade">;
type VendaCalculo = Pick<
  Venda,
  "descontoCentavos" | "formaPagamento" | "taxaRepassada" | "taxaCentesimos"
> & { itens: ItemCalculo[] };

export interface ValoresVenda {
  subtotal: number;
  desconto: number;
  total: number;
  /** Nulo quando o custo de algum item não é conhecido; o lucro também fica nulo. */
  custo: number | null;
  taxa: number;
  lucro: number | null;
  /** Percentual sobre o custo; nulo quando o custo é zero ou desconhecido. */
  lucroPercentual: number | null;
}

/** Percentual do subtotal que um funcionário pode dar de desconto. O banco aplica o mesmo limite. */
export const LIMITE_DESCONTO_FUNCIONARIO = 5;
export const descontoMaximoFuncionario = (subtotalCentavos: number) =>
  Math.floor((subtotalCentavos * LIMITE_DESCONTO_FUNCIONARIO) / 100);

export const usaMaquininha = (forma: FormaPagamento) => forma === "debito" || forma === "credito";

const calcularLucro = (total: number, custo: number | null, taxa: number) => {
  if (custo === null) return { custo, lucro: null, lucroPercentual: null };
  const lucro = total - custo - taxa;
  return { custo, lucro, lucroPercentual: custo === 0 ? null : (lucro / custo) * 100 };
};

const soma = (valores: number[]) => valores.reduce((a, b) => a + b, 0);
const subtotalItem = (i: ItemCalculo) => i.precoVendaCentavos * i.quantidade;
const somarCustos = (itens: ItemCalculo[]) =>
  itens.reduce<number | null>(
    (t, i) =>
      t === null || i.precoCompraCentavos === null ? null : t + i.precoCompraCentavos * i.quantidade,
    0,
  );

export function calcularVenda(venda: VendaCalculo): ValoresVenda {
  const subtotal = soma(venda.itens.map(subtotalItem));
  const desconto = venda.descontoCentavos;
  const total = subtotal - desconto;
  const cobraTaxa = usaMaquininha(venda.formaPagamento) && !venda.taxaRepassada;
  const taxa = cobraTaxa ? Math.round((total * venda.taxaCentesimos) / 10_000) : 0;
  return { subtotal, desconto, total, taxa, ...calcularLucro(total, somarCustos(venda.itens), taxa) };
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
  const total = subtotal - desconto;
  return {
    subtotal,
    desconto,
    total,
    taxa,
    ...calcularLucro(total, somarCustos(indices.map((i) => venda.itens[i])), taxa),
  };
}

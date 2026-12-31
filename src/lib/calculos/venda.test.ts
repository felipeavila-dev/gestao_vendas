import { describe, expect, it } from "vitest";

import { calcularParteDaVenda, calcularVenda, ratear } from "./venda";

const item = (compra: number | null, venda: number, quantidade = 1, categoriaId = "a") => ({
  precoCompraCentavos: compra,
  precoVendaCentavos: venda,
  quantidade,
  categoriaId,
});
const credito = {
  descontoCentavos: 10000,
  formaPagamento: "credito" as const,
  taxaRepassada: false,
  taxaCentesimos: 400,
};

describe("calcularVenda", () => {
  it("segue o exemplo do CLAUDE.md", () => {
    const r = calcularVenda({ ...credito, itens: [item(200000, 260000)] });
    expect(r).toMatchObject({ total: 250000, taxa: 10000, lucro: 40000, lucroPercentual: 20 });
  });
  it("não cobra a taxa repassada", () => {
    const r = calcularVenda({ ...credito, taxaRepassada: true, itens: [item(200000, 260000)] });
    expect(r).toMatchObject({ taxa: 0, lucro: 50000, lucroPercentual: 25 });
  });
  it("ignora a taxa fora de débito e crédito", () => {
    const r = calcularVenda({ ...credito, formaPagamento: "pix", itens: [item(200000, 260000)] });
    expect(r.taxa).toBe(0);
  });
  it("soma vários itens e quantidades", () => {
    const r = calcularVenda({
      ...credito, formaPagamento: "pix", descontoCentavos: 0,
      itens: [item(100, 250, 2), item(300, 200)],
    });
    expect(r).toMatchObject({ subtotal: 700, custo: 500, lucro: 200 });
  });
  it("devolve percentual nulo quando o custo é zero", () => {
    expect(calcularVenda({ ...credito, itens: [item(0, 20000)] }).lucroPercentual).toBeNull();
  });
  it("não calcula lucro com custo desconhecido", () => {
    const itens = [item(null, 5000), item(100, 5000, 1, "b")];
    expect(calcularVenda({ ...credito, itens })).toMatchObject({ total: 0, custo: null, lucro: null });
    const parte = calcularParteDaVenda({ ...credito, itens }, (i) => i.categoriaId === "b");
    expect(parte.custo).toBe(100);
  });
  it("arredonda a taxa para o centavo", () => {
    const r = calcularVenda({ ...credito, descontoCentavos: 0, taxaCentesimos: 349, itens: [item(0, 9999)] });
    expect(r.taxa).toBe(349);
  });
});

describe("rateio", () => {
  it("fecha com o total", () => {
    expect(ratear(100, [1, 1, 1])).toEqual([34, 33, 33]);
    expect(ratear(1, [5, 5])).toEqual([1, 0]);
    expect(ratear(0, [3, 7])).toEqual([0, 0]);
  });
  it("divide a venda por categoria sem perder centavos", () => {
    const venda = {
      ...credito, descontoCentavos: 1001, taxaCentesimos: 349,
      itens: [item(500, 3333, 1, "a"), item(700, 3333, 2, "b"), item(100, 777, 3, "c")],
    };
    const partes = ["a", "b", "c"].map((c) => calcularParteDaVenda(venda, (i) => i.categoriaId === c));
    const inteira = calcularVenda(venda);
    for (const campo of ["total", "taxa", "custo", "lucro", "desconto"] as const) {
      expect(partes.reduce((t, p) => t + p[campo]!, 0)).toBe(inteira[campo]);
    }
  });
});

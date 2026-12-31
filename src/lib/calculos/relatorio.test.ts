import { describe, expect, it } from "vitest";

import { criarBancoMock } from "@/lib/mocks";
import { mesAtual, periodoPredefinido } from "@/lib/datas";
import { montarRelatorio, montarSerie } from "./relatorio";

const banco = criarBancoMock("2026-12-31");
const periodo = mesAtual("2026-12-31");
const base = { vendas: banco.vendas, despesas: banco.despesas, periodo };

describe("montarRelatorio", () => {
  it("lista canceladas, mas não as soma", () => {
    const r = montarRelatorio(base);
    const canceladas = r.linhas.filter((l) => l.venda.status === "cancelada");
    expect(canceladas).toHaveLength(1);
    expect(r.quantidadeVendas).toBe(r.linhas.length - 1);
    const semCanceladas = montarRelatorio({
      ...base, vendas: banco.vendas.filter((v) => v.status === "concluida"),
    });
    expect(semCanceladas.totalVendas).toBe(r.totalVendas);
  });
  it("desconta despesas somente sem filtro de venda", () => {
    const r = montarRelatorio(base);
    expect(r.resultado).toBe(r.lucroVendas - r.totalDespesas);
    const f = montarRelatorio({ ...base, formaPagamento: "pix" });
    expect(f.resultado).toBe(f.lucroVendas);
    expect(f.linhas.every((l) => l.venda.formaPagamento === "pix")).toBe(true);
  });
  it("as categorias somam o total geral", () => {
    const soma = banco.categorias.reduce(
      (t, c) => t + montarRelatorio({ ...base, categoriaId: c.id }).totalVendas, 0);
    expect(soma).toBe(montarRelatorio(base).totalVendas);
  });
  it("a série fecha com os totais em todos os agrupamentos", () => {
    for (const p of [periodo, periodoPredefinido("7dias", "2026-12-31"), { inicio: "2026-01-15", fim: "2026-12-31" }]) {
      const r = montarRelatorio({ ...base, periodo: p });
      expect(r.serie.reduce((t, s) => t + s.vendas, 0)).toBe(r.totalVendas);
      expect(r.serie.reduce((t, s) => t + s.despesas, 0)).toBe(r.totalDespesas);
    }
  });
});

it("agrupa por dia, semana e mês", () => {
  const rotulos = (inicio: string, fim: string) => montarSerie([], [], { inicio, fim }).map((p) => p.rotulo);
  expect(rotulos("2026-12-30", "2026-12-31")).toEqual(["30/12", "31/12"]);
  expect(rotulos("2026-12-01", "2026-12-31")).toEqual(["01–07/12", "08–14/12", "15–21/12", "22–28/12", "29–31/12"]);
  expect(rotulos("2026-01-15", "2026-12-31")).toHaveLength(12);
});

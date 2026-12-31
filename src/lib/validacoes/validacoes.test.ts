import { expect, it } from "vitest";

import { hoje, periodoPredefinido } from "@/lib/datas";
import { formatarCnpj } from "@/lib/formatos";
import { vendaSchema } from ".";
import { cnpjValido } from "./cnpj";

it("valida CNPJ numérico e alfanumérico", () => {
  expect(cnpjValido("11.222.333/0001-81")).toBe(true);
  expect(cnpjValido("12.ABC.345/01DE-35")).toBe(true);
  expect(cnpjValido("11.222.333/0001-82")).toBe(false);
  expect(cnpjValido("12.ABC.345/01DE-36")).toBe(false);
  expect(cnpjValido("00000000000000")).toBe(false);
  expect(formatarCnpj("12abc34501de35")).toBe("12.ABC.345/01DE-35");
});
it("usa o dia de São Paulo", () => {
  expect(hoje(new Date("2027-01-01T01:00:00Z"))).toBe("2026-12-31");
  expect(periodoPredefinido("7dias", "2027-01-03")).toEqual({ inicio: "2026-12-28", fim: "2027-01-03" });
  expect(periodoPredefinido("mes", "2028-02-10").fim).toBe("2028-02-29");
});
it("valida desconto, estoque e taxa da venda", () => {
  const item = { origem: "manual", nome: "X", descricao: "Y", precoCompraCentavos: 1, precoVendaCentavos: 100, quantidade: 1 };
  const venda = { itens: [item], formaPagamento: "pix", taxaRepassada: false, data: "2026-12-31" };
  const caminhos = (v: object) => vendaSchema.safeParse({ ...venda, ...v }).error?.issues.map((i) => i.path.join("."));
  expect(caminhos({})).toBeUndefined();
  expect(caminhos({ descontoCentavos: 101 })).toEqual(["descontoCentavos"]);
  expect(caminhos({ formaPagamento: "credito" })).toEqual(["taxaCentesimos"]);
  expect(caminhos({ formaPagamento: "credito", taxaRepassada: true })).toBeUndefined();
  expect(caminhos({ itens: [{ ...item, origem: "catalogo", estoqueDisponivel: 1, quantidade: 2 }] })).toEqual(["itens.0.quantidade"]);
  expect(caminhos({ itens: [] })).toEqual(["itens"]);
  // null é o valor de um campo numérico apagado
  expect(caminhos({ descontoCentavos: null, taxaCentesimos: null })).toBeUndefined();
  expect(caminhos({ formaPagamento: "debito", taxaCentesimos: null })).toEqual(["taxaCentesimos"]);
  expect(caminhos({ itens: [{ ...item, quantidade: null }] })).toEqual(["itens.0.quantidade"]);
});

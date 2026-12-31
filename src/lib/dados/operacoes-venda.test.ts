import { expect, it } from "vitest";

import { criarBancoMock } from "@/lib/mocks";
import type { NovaVenda } from "@/types";
import { cancelarVendaNoBanco, registrarVendaNoBanco } from "./operacoes-venda";

const item = (produtoId: string | undefined, quantidade: number) => ({
  origem: produtoId ? ("catalogo" as const) : ("manual" as const),
  produtoId,
  nome: "Item",
  descricao: "",
  quantidade,
  precoCompraCentavos: 100,
  precoVendaCentavos: produtoId === "prod-1" ? 289900 : 200,
});
const venda = (...itens: ReturnType<typeof item>[]): NovaVenda => ({
  itens,
  descontoCentavos: 0,
  formaPagamento: "pix",
  taxaRepassada: false,
  taxaCentesimos: 0,
  data: "2026-12-31",
});
const novo = () => structuredClone(criarBancoMock("2026-12-31"));

it("baixa o estoque e devolve no cancelamento, uma única vez", () => {
  const b = novo();
  const v = registrarVendaNoBanco(b, venda(item("prod-1", 2), item(undefined, 5)));
  expect(b.produtos[0].quantidade).toBe(4);
  cancelarVendaNoBanco(b, v.id);
  expect(b.produtos[0].quantidade).toBe(6);
  expect(v.status).toBe("cancelada");
  expect(() => cancelarVendaNoBanco(b, v.id)).toThrow();
  expect(b.produtos[0].quantidade).toBe(6);
});
it("o funcionário vende em seu nome, mas não cancela", () => {
  const b = novo();
  b.usuarioAtualId = "usu-2";
  const v = registrarVendaNoBanco(b, venda(item("prod-1", 1)));
  expect(v.vendedorId).toBe("usu-2");
  expect(() => cancelarVendaNoBanco(b, v.id)).toThrow("Só administradores");
  expect(b.produtos[0].quantidade).toBe(5);
});
it("o funcionário só vende do catálogo, pelo preço do cadastro", () => {
  const b = novo();
  b.usuarioAtualId = "usu-2";
  const barato = { ...item("prod-1", 1), precoVendaCentavos: 1 };
  expect(() => registrarVendaNoBanco(b, venda(barato))).toThrow("diferente do cadastro");
  expect(() => registrarVendaNoBanco(b, venda(item("prod-1", 1), item(undefined, 1)))).toThrow(
    "itens manuais",
  );
  const v = registrarVendaNoBanco(b, venda(item("prod-1", 1)));
  expect(v.itens[0].precoCompraCentavos).toBe(215000);
});
it("limita o desconto do funcionário a 5% do subtotal", () => {
  const b = novo();
  const comDesconto = (descontoCentavos: number) => ({ ...venda(item("prod-1", 1)), descontoCentavos });
  registrarVendaNoBanco(b, comDesconto(20000)); // administrador: sem limite
  b.usuarioAtualId = "usu-2";
  expect(() => registrarVendaNoBanco(b, comDesconto(14496))).toThrow("máximo é de 5%");
  registrarVendaNoBanco(b, comDesconto(14495));
});
it("soma itens repetidos e não altera nada quando falta estoque", () => {
  const b = novo();
  const antes = structuredClone(b);
  expect(() =>
    registrarVendaNoBanco(b, venda(item("prod-2", 1), item("prod-1", 4), item("prod-1", 3))),
  ).toThrow("há 6 em estoque");
  expect(b).toEqual(antes);
});

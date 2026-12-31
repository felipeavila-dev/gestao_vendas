import { expect, it } from "vitest";

import { criarBancoMock } from "@/lib/mocks";
import type { NovaVenda } from "@/types";
import { cancelarVendaNoBanco, registrarVendaNoBanco } from "./operacoes-venda";

const item = (produtoId: string | undefined, quantidade: number) => ({
  origem: produtoId ? ("catalogo" as const) : ("manual" as const),
  produtoId, nome: "Item", descricao: "", quantidade,
  precoCompraCentavos: 100, precoVendaCentavos: 200,
});
const venda = (...itens: ReturnType<typeof item>[]): NovaVenda => ({
  itens, descontoCentavos: 0, formaPagamento: "pix", taxaRepassada: false,
  taxaCentesimos: 0, data: "2026-12-31",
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
it("soma itens repetidos e não altera nada quando falta estoque", () => {
  const b = novo();
  const antes = structuredClone(b);
  expect(() => registrarVendaNoBanco(b, venda(item("prod-2", 1), item("prod-1", 4), item("prod-1", 3)))).toThrow("há 6 em estoque");
  expect(b).toEqual(antes);
});

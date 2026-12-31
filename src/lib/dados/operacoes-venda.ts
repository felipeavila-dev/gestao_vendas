import type { BancoMock } from "@/lib/mocks";
import type { NovaVenda, Venda } from "@/types";
import { ErroDados, novoId } from "./armazenamento";

/** Valida todo o estoque antes de alterar qualquer coisa. */
export function registrarVendaNoBanco(banco: BancoMock, nova: NovaVenda): Venda {
  const pedidos = new Map<string, number>();
  for (const item of nova.itens) {
    if (item.produtoId) {
      pedidos.set(item.produtoId, (pedidos.get(item.produtoId) ?? 0) + item.quantidade);
    }
  }
  const baixas = [...pedidos].map(([id, quantidade]) => {
    const produto = banco.produtos.find((p) => p.id === id);
    if (!produto) throw new ErroDados("Um dos produtos não existe mais no catálogo.");
    if (quantidade > produto.quantidade) {
      throw new ErroDados(`${produto.nome}: há ${produto.quantidade} em estoque.`);
    }
    return { produto, quantidade };
  });
  baixas.forEach(({ produto, quantidade }) => (produto.quantidade -= quantidade));

  const venda: Venda = {
    ...nova,
    id: novoId(),
    numero: Math.max(0, ...banco.vendas.map((v) => v.numero)) + 1,
    status: "concluida",
    itens: nova.itens.map((item) => ({
      ...item,
      id: novoId(),
      categoriaNome: banco.categorias.find((c) => c.id === item.categoriaId)?.nome,
    })),
  };
  banco.vendas.push(venda);
  return venda;
}

export function cancelarVendaNoBanco(banco: BancoMock, id: string) {
  const venda = banco.vendas.find((v) => v.id === id);
  if (!venda) throw new ErroDados("Venda não encontrada.");
  if (venda.status === "cancelada") throw new ErroDados("Esta venda já foi cancelada.");
  venda.status = "cancelada";
  for (const item of venda.itens) {
    const produto = banco.produtos.find((p) => p.id === item.produtoId);
    if (produto) produto.quantidade += item.quantidade;
  }
}

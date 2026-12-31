import { descontoMaximoFuncionario, LIMITE_DESCONTO_FUNCIONARIO } from "@/lib/calculos/venda";
import type { BancoMock } from "@/lib/mocks";
import type { NovaVenda, Venda } from "@/types";
import { ErroDados, ehAdministrador, exigirAdministrador, novoId, usuarioAtual } from "./armazenamento";

/** Valida todo o estoque antes de alterar qualquer coisa. */
export function registrarVendaNoBanco(banco: BancoMock, nova: NovaVenda): Venda {
  const administrador = ehAdministrador(banco);
  if (!administrador && nova.itens.some((i) => i.origem !== "catalogo" || !i.produtoId)) {
    throw new ErroDados("Só administradores podem vender itens manuais.");
  }
  const subtotal = nova.itens.reduce((t, i) => t + i.precoVendaCentavos * i.quantidade, 0);
  if (!administrador && nova.descontoCentavos > descontoMaximoFuncionario(subtotal)) {
    throw new ErroDados(`O desconto máximo é de ${LIMITE_DESCONTO_FUNCIONARIO}%.`);
  }
  const pedidos = new Map<string, number>();
  for (const item of nova.itens) {
    if (item.produtoId) {
      pedidos.set(item.produtoId, (pedidos.get(item.produtoId) ?? 0) + item.quantidade);
    }
  }
  const baixas = [...pedidos].map(([id, quantidade]) => {
    const produto = banco.produtos.find((p) => p.id === id);
    if (!produto) throw new ErroDados("Um dos produtos não existe mais no catálogo.");
    const outroPreco = nova.itens.some(
      (i) => i.produtoId === id && i.precoVendaCentavos !== produto.precoVendaCentavos,
    );
    if (!administrador && outroPreco) {
      throw new ErroDados(`${produto.nome}: o preço de venda é diferente do cadastro. Atualize a página.`);
    }
    if (quantidade > produto.quantidade) {
      throw new ErroDados(`${produto.nome}: há ${produto.quantidade} em estoque.`);
    }
    return { produto, quantidade };
  });
  baixas.forEach(({ produto, quantidade }) => (produto.quantidade -= quantidade));

  const vendedor = usuarioAtual(banco);
  const venda: Venda = {
    ...nova,
    vendedorId: vendedor.id,
    vendedorNome: vendedor.nome,
    id: novoId(),
    numero: Math.max(0, ...banco.vendas.map((v) => v.numero)) + 1,
    status: "concluida",
    itens: nova.itens.map((item) => ({
      ...item,
      id: novoId(),
      precoCompraCentavos: administrador
        ? item.precoCompraCentavos
        : (banco.produtos.find((p) => p.id === item.produtoId)?.precoCompraCentavos ?? null),
      categoriaNome: banco.categorias.find((c) => c.id === item.categoriaId)?.nome,
    })),
  };
  banco.vendas.push(venda);
  return venda;
}

export function cancelarVendaNoBanco(banco: BancoMock, id: string) {
  exigirAdministrador(banco);
  const venda = banco.vendas.find((v) => v.id === id);
  if (!venda) throw new ErroDados("Venda não encontrada.");
  if (venda.status === "cancelada") throw new ErroDados("Esta venda já foi cancelada.");
  venda.status = "cancelada";
  for (const item of venda.itens) {
    const produto = banco.produtos.find((p) => p.id === item.produtoId);
    if (produto) produto.quantidade += item.quantidade;
  }
}

/** Completa o custo que faltava; não altera um custo já informado. */
export function informarCustoNoBanco(banco: BancoMock, itemId: string, custoCentavos: number) {
  exigirAdministrador(banco);
  const item = banco.vendas.flatMap((v) => v.itens).find((i) => i.id === itemId);
  if (!item || item.precoCompraCentavos !== null) throw new ErroDados("O custo deste item já foi informado.");
  item.precoCompraCentavos = custoCentavos;
}

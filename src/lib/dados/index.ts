import type { Categoria, Despesa, Empresa, NovaVenda, Produto, Venda } from "@/types";
import { ErroDados, gravar, ler, novoId } from "./armazenamento";
import { cancelarVendaNoBanco, registrarVendaNoBanco } from "./operacoes-venda";

export { assinarAlteracoes, mensagemDeErro, restaurarDadosDeTeste } from "./armazenamento";

function salvarEm<T extends { id: string }>(lista: T[], dados: Omit<T, "id">, id?: string) {
  if (!id) {
    lista.unshift({ ...dados, id: novoId() } as T);
    return;
  }
  const indice = lista.findIndex((item) => item.id === id);
  if (indice < 0) throw new ErroDados("Este cadastro não existe mais.");
  lista[indice] = { ...dados, id } as T;
}

// Empresa e acesso
export const obterEmpresa = () => ler((b) => b.empresa);
export const cadastrarEmpresa = (empresa: Empresa) =>
  gravar((b) => {
    b.empresa = empresa;
  });
export const alterarLogotipo = (logotipo?: string) =>
  gravar((b) => {
    b.empresa.logotipo = logotipo;
  });
/** Simulado na fase 1: nenhuma credencial é verificada nem guardada. */
export const entrar = () => ler(() => undefined);
export const enviarRecuperacaoSenha = () => ler(() => undefined);
export const redefinirSenha = () => ler(() => undefined);

// Categorias
export const listarCategorias = () =>
  ler((b) => [...b.categorias].sort((a, c) => a.nome.localeCompare(c.nome, "pt-BR")));
export const salvarCategoria = (dados: Omit<Categoria, "id">, id?: string) =>
  gravar((b) => salvarEm(b.categorias, dados, id));
export const excluirCategoria = (id: string) =>
  gravar((b) => {
    b.categorias = b.categorias.filter((c) => c.id !== id);
    b.produtos.forEach((p) => {
      if (p.categoriaId === id) p.categoriaId = undefined;
    });
  });

// Produtos
export const listarProdutos = () => ler((b) => b.produtos);
export const salvarProduto = (dados: Omit<Produto, "id">, id?: string) =>
  gravar((b) => salvarEm(b.produtos, dados, id));
export const excluirProduto = (id: string) =>
  gravar((b) => {
    b.produtos = b.produtos.filter((p) => p.id !== id);
  });

// Despesas
export const listarDespesas = () =>
  ler((b) => [...b.despesas].sort((a, c) => c.data.localeCompare(a.data)));
export const salvarDespesa = (dados: Omit<Despesa, "id">, id?: string) =>
  gravar((b) => salvarEm(b.despesas, dados, id));
export const excluirDespesa = (id: string) =>
  gravar((b) => {
    b.despesas = b.despesas.filter((d) => d.id !== id);
  });

// Vendas
export const listarVendas = (): Promise<Venda[]> =>
  ler((b) =>
    [...b.vendas].sort((a, c) => c.data.localeCompare(a.data) || c.numero - a.numero),
  );
export const registrarVenda = (venda: NovaVenda) => gravar((b) => registrarVendaNoBanco(b, venda));
export const cancelarVenda = (id: string) => gravar((b) => cancelarVendaNoBanco(b, id));

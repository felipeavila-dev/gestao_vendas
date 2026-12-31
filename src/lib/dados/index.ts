import type { Categoria, Despesa, Empresa, NovaVenda, Produto, Usuario, Venda } from "@/types";
import type { BancoMock } from "@/lib/mocks";
import { ehAdministrador, ErroDados, exigirAdministrador, gravar, ler, novoId, usuarioAtual } from "./armazenamento";
import { cancelarVendaNoBanco, informarCustoNoBanco, registrarVendaNoBanco } from "./operacoes-venda";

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

/** Grava somente se quem está usando for administrador. */
const gravarComoAdministrador = <T>(altera: (banco: BancoMock) => T) =>
  gravar((b) => {
    exigirAdministrador(b);
    return altera(b);
  });

/** O funcionário não recebe os custos. */
const ocultarCusto = <T extends { precoCompraCentavos: number | null }>(b: BancoMock, itens: T[]) =>
  ehAdministrador(b) ? itens : itens.map((i) => ({ ...i, precoCompraCentavos: null }));

// Empresa
export const obterEmpresa = () => ler((b) => b.empresa);
export const cadastrarEmpresa = (empresa: Empresa) =>
  gravar((b) => {
    if (empresa.cnpj === b.empresa.cnpj) throw new ErroDados("Este CNPJ já está cadastrado.");
    b.empresa = empresa;
    const administrador = b.usuarios[0];
    administrador.nome = empresa.responsavel ?? "Administrador";
    administrador.email = empresa.email;
    b.usuarioAtualId = administrador.id;
  });
export const alterarLogotipo = (logotipo?: string) =>
  gravarComoAdministrador((b) => {
    b.empresa.logotipo = logotipo;
  });

// Acesso, simulado na fase 1: nenhuma senha é verificada nem guardada.
/** O e-mail de alguém da equipe entra com o perfil dessa pessoa; qualquer outro, como administrador. */
export const entrar = (email: string) =>
  gravar((b) => {
    const pessoa = b.usuarios.find((u) => u.email.toLowerCase() === email.toLowerCase()) ?? b.usuarios[0];
    if (!pessoa.ativo) throw new ErroDados("Seu acesso está desativado. Fale com o administrador.");
    b.usuarioAtualId = pessoa.id;
    return pessoa;
  });
export const obterUsuarioAtual = () => ler(usuarioAtual);
export const enviarRecuperacaoSenha = () => ler(() => undefined);
export const redefinirSenha = () => ler(() => undefined);

// Equipe
export const listarUsuarios = () =>
  ler((b) =>
    ehAdministrador(b)
      ? [...b.usuarios].sort((a, c) => Number(c.ativo) - Number(a.ativo) || a.nome.localeCompare(c.nome, "pt-BR"))
      : [usuarioAtual(b)],
  );
export const cadastrarUsuario = (dados: Pick<Usuario, "nome" | "email" | "perfil">) =>
  gravarComoAdministrador((b) => {
    if (b.usuarios.some((u) => u.email.toLowerCase() === dados.email.toLowerCase())) {
      throw new ErroDados("Já existe uma pessoa com este e-mail.");
    }
    b.usuarios.push({ ...dados, id: novoId(), ativo: true });
  });
export const alterarUsuario = (id: string, dados: Pick<Usuario, "nome" | "perfil" | "ativo">) =>
  gravarComoAdministrador((b) => {
    const pessoa = b.usuarios.find((u) => u.id === id);
    if (!pessoa) throw new ErroDados("Pessoa não encontrada.");
    if (id === b.usuarioAtualId && (dados.perfil !== pessoa.perfil || !dados.ativo)) {
      throw new ErroDados("Você não pode mudar o próprio perfil nem desativar o próprio acesso.");
    }
    Object.assign(pessoa, { nome: dados.nome, perfil: dados.perfil, ativo: dados.ativo });
    b.vendas.forEach((v) => {
      if (v.vendedorId === id) v.vendedorNome = dados.nome;
    });
  });

// Categorias
export const listarCategorias = () =>
  ler((b) => [...b.categorias].sort((a, c) => a.nome.localeCompare(c.nome, "pt-BR")));
export const salvarCategoria = (dados: Omit<Categoria, "id">, id?: string) =>
  gravarComoAdministrador((b) => salvarEm(b.categorias, dados, id));
export const excluirCategoria = (id: string) =>
  gravarComoAdministrador((b) => {
    b.categorias = b.categorias.filter((c) => c.id !== id);
    b.produtos.forEach((p) => {
      if (p.categoriaId === id) p.categoriaId = undefined;
    });
  });

// Produtos
export const listarProdutos = () => ler((b) => ocultarCusto(b, b.produtos));
export const salvarProduto = (dados: Omit<Produto, "id">, id?: string) =>
  gravarComoAdministrador((b) => salvarEm(b.produtos, dados, id));
export const excluirProduto = (id: string) =>
  gravarComoAdministrador((b) => {
    b.produtos = b.produtos.filter((p) => p.id !== id);
  });

// Despesas
export const listarDespesas = () =>
  ler((b) => (ehAdministrador(b) ? [...b.despesas].sort((a, c) => c.data.localeCompare(a.data)) : []));
export const salvarDespesa = (dados: Omit<Despesa, "id">, id?: string) =>
  gravarComoAdministrador((b) => salvarEm(b.despesas, dados, id));
export const excluirDespesa = (id: string) =>
  gravarComoAdministrador((b) => {
    b.despesas = b.despesas.filter((d) => d.id !== id);
  });

// Vendas: o funcionário só recebe as próprias
export const listarVendas = (): Promise<Venda[]> =>
  ler((b) =>
    b.vendas
      .filter((v) => ehAdministrador(b) || v.vendedorId === b.usuarioAtualId)
      .map((v) => ({ ...v, itens: ocultarCusto(b, v.itens) }))
      .sort((a, c) => c.data.localeCompare(a.data) || c.numero - a.numero),
  );
export const registrarVenda = (venda: NovaVenda) => gravar((b) => registrarVendaNoBanco(b, venda));
export const cancelarVenda = (id: string) => gravar((b) => cancelarVendaNoBanco(b, id));
export const informarCustoItem = (itemId: string, custoCentavos: number) =>
  gravar((b) => informarCustoNoBanco(b, itemId, custoCentavos));

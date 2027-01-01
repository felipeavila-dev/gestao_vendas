// Único ponto de acesso a dados. O que cada pessoa vê é decidido pelo banco (RLS).
import { alterarSenhaFuncionarioAcao, cadastrarEmpresaAcao, cadastrarPessoaAcao, trocarSenhaInicialAcao } from "@/lib/servidor/acoes";
import { supabase, supabaseSemSessao } from "@/lib/supabase/navegador";
import type { CadastroForm, NovaPessoaForm, RedefinirSenhaForm } from "@/lib/validacoes";
import type { Categoria, Compra, Despesa, Empresa, NovaVenda, Produto, Usuario, Venda } from "@/types";
import { ErroDados, traduzirErro } from "./erros";

export { mensagemDeErro } from "./erros";

// ---------------------------------------------------------------- Utilitários

const EVENTO = "gestao-vendas:dados-alterados";
const avisar = () => window.dispatchEvent(new Event(EVENTO));
export function assinarAlteracoes(aoAlterar: () => void) {
  window.addEventListener(EVENTO, aoAlterar);
  return () => window.removeEventListener(EVENTO, aoAlterar);
}

type Resposta<T> = { data: T; error: { code?: string; message: string } | null };
async function exigir<T>(consulta: PromiseLike<Resposta<T>>): Promise<NonNullable<T>> {
  const { data, error } = await consulta;
  if (error) throw traduzirErro(error);
  return data as NonNullable<T>;
}
async function executar(consulta: PromiseLike<Resposta<unknown>>) {
  await exigir(consulta);
  avisar();
}
/** Confirma que a alteração atingiu um registro; sem permissão, o banco apenas ignora. */
async function alterar(consulta: PromiseLike<Resposta<unknown[] | null>>) {
  const linhas = await exigir(consulta);
  if (!linhas.length) throw new ErroDados("Este cadastro não existe mais ou você não pode alterá-lo.");
  avisar();
}

/** O Supabase devolve no máximo 1000 linhas por vez; relatórios precisam de todas. */
async function todas<T>(pagina: (de: number, ate: number) => PromiseLike<Resposta<T[] | null>>) {
  const linhas: T[] = [];
  for (;;) {
    const parte = await exigir(pagina(linhas.length, linhas.length + 999));
    linhas.push(...parte);
    if (parte.length < 1000) return linhas;
  }
}

// -------------------------------------------------------------------- Imagens

const imagens = () => supabase().storage.from("imagens");

async function urlsDasImagens(caminhos: (string | null)[]) {
  const validos = caminhos.filter((c): c is string => Boolean(c));
  const urls = new Map<string, string>();
  for (let i = 0; i < validos.length; i += 500) {
    const { data } = await imagens().createSignedUrls(validos.slice(i, i + 500), 60 * 60);
    data?.forEach((d) => d.path && d.signedUrl && urls.set(d.path, d.signedUrl));
  }
  return urls;
}

/** Envia uma imagem em data URL para a pasta da empresa. */
async function enviarImagem(dataUrl: string, prefixo: string) {
  const empresaId = await exigir<string | null>(supabase().rpc("empresa_atual"));
  const arquivo = await (await fetch(dataUrl)).blob();
  // randomUUID não existe em http:// fora do localhost (acesso pelo celular na rede local).
  const aleatorio = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
  const caminho = `${empresaId}/${prefixo}-${aleatorio}.${arquivo.type.split("/")[1]}`;
  const { error } = await imagens().upload(caminho, arquivo, { contentType: arquivo.type });
  if (error) throw new ErroDados("Não foi possível enviar a imagem.");
  return caminho;
}
const apagarImagem = async (caminho?: string | null) => {
  // Uma imagem órfã não afeta o usuário; a falha é ignorada.
  if (caminho) await imagens().remove([caminho]);
};

// -------------------------------------------------------------------- Empresa

export async function obterEmpresa(): Promise<Empresa> {
  const e = await exigir(
    supabase().from("empresas").select("nome, cnpj, responsavel, email, logotipo_caminho").single(),
  );
  const urls = await urlsDasImagens([e.logotipo_caminho]);
  return {
    nome: e.nome,
    cnpj: e.cnpj,
    responsavel: e.responsavel ?? undefined,
    email: e.email,
    logotipo: urls.get(e.logotipo_caminho),
  };
}

export async function alterarLogotipo(logotipo?: string) {
  const atual = await exigir(supabase().from("empresas").select("id, logotipo_caminho").single());
  const novo = logotipo ? await enviarImagem(logotipo, "logo") : null;
  await alterar(
    supabase().from("empresas").update({ logotipo_caminho: novo }).eq("id", atual.id).select("id"),
  );
  await apagarImagem(atual.logotipo_caminho);
}

export async function cadastrarEmpresa(formulario: CadastroForm) {
  const resultado = await cadastrarEmpresaAcao(formulario);
  if ("erro" in resultado) throw new ErroDados(resultado.erro);
  return resultado;
}

// --------------------------------------------------------------------- Acesso

/** Devolve null sem sessão ou quando o acesso foi desativado. */
export async function obterUsuarioAtual(): Promise<Usuario | null> {
  const { data } = await supabase().auth.getSession();
  if (!data.session) return null;
  return exigir<Usuario | null>(
    supabase()
      .from("usuarios")
      .select("id, nome, email, perfil, ativo, senha_provisoria")
      .eq("id", data.session.user.id)
      .maybeSingle(),
  ) as Promise<Usuario | null>;
}

export async function entrar(email: string, senha: string) {
  const { error } = await supabase().auth.signInWithPassword({ email, password: senha });
  if (error) throw traduzirErro(error);
  const usuario = await obterUsuarioAtual();
  if (!usuario) {
    await sair();
    throw new ErroDados("Seu acesso está desativado. Fale com o administrador.");
  }
  return usuario;
}

export async function sair() {
  await supabase().auth.signOut({ scope: "local" });
}

export async function enviarRecuperacaoSenha(email: string) {
  const { error } = await supabaseSemSessao().auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/login`,
  });
  if (error) throw traduzirErro(error);
}

/** Encerra o primeiro acesso, com ou sem troca de senha. */
export const concluirPrimeiroAcesso = () => executar(supabase().rpc("concluir_primeiro_acesso"));

export async function trocarSenhaInicial(formulario: RedefinirSenhaForm) {
  const email = (await obterUsuarioAtual())?.email;
  const { erro } = await trocarSenhaInicialAcao(formulario);
  if (erro) throw new ErroDados(erro);
  // A troca pode encerrar a sessão; entra de novo com a senha nova.
  if (email) await entrar(email, formulario.senha);
  await concluirPrimeiroAcesso();
}

export async function redefinirSenha(senha: string) {
  const { data } = await supabase().auth.getSession();
  if (!data.session) throw new ErroDados("O link expirou. Peça um novo em “Esqueci minha senha”.");
  if ((await obterUsuarioAtual())?.perfil === "funcionario") {
    await sair();
    throw new ErroDados("Peça a nova senha ao administrador da sua empresa.");
  }
  const { error } = await supabase().auth.updateUser({ password: senha });
  if (error) throw traduzirErro(error);
  await concluirPrimeiroAcesso();
  await sair();
}

// --------------------------------------------------------------------- Equipe

export async function listarUsuarios() {
  const usuarios = await todas<Usuario>((de, ate) =>
    supabase().from("usuarios").select("id, nome, email, perfil, ativo").order("id").range(de, ate),
  );
  return usuarios.sort((a, b) => Number(b.ativo) - Number(a.ativo) || a.nome.localeCompare(b.nome, "pt-BR"));
}

export async function cadastrarUsuario(pessoa: NovaPessoaForm) {
  const { erro } = await cadastrarPessoaAcao(pessoa);
  if (erro) throw new ErroDados(erro);
  avisar();
}

export async function alterarSenhaFuncionario(id: string, formulario: RedefinirSenhaForm) {
  const { erro } = await alterarSenhaFuncionarioAcao(id, formulario);
  if (erro) throw new ErroDados(erro);
}

export const alterarUsuario = (id: string, d: Pick<Usuario, "nome" | "perfil" | "ativo">) =>
  executar(
    supabase().rpc("alterar_usuario", { p_id: id, p_nome: d.nome, p_perfil: d.perfil, p_ativo: d.ativo }),
  );

// ----------------------------------------------------------------- Categorias

export async function listarCategorias() {
  const categorias = await todas<Categoria>((de, ate) =>
    supabase().from("categorias").select("id, nome, descricao").order("id").range(de, ate),
  );
  return categorias.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}
export const salvarCategoria = ({ nome, descricao }: Omit<Categoria, "id">, id?: string) =>
  id
    ? alterar(supabase().from("categorias").update({ nome, descricao }).eq("id", id).select("id"))
    : executar(supabase().from("categorias").insert({ nome, descricao }));
export const excluirCategoria = (id: string) =>
  alterar(supabase().from("categorias").delete().eq("id", id).select("id"));

// ------------------------------------------------------------------- Produtos

interface LinhaProduto {
  id: string;
  nome: string;
  numero_serie: string | null;
  foto_caminho: string | null;
  descricao: string | null;
  categoria_id: string | null;
  preco_venda_centavos: number;
  quantidade: number;
  data_compra: string;
}

export async function listarProdutos(): Promise<Produto[]> {
  const [linhas, custos] = await Promise.all([
    todas<LinhaProduto>((de, ate) =>
      supabase()
        .from("produtos")
        .select(
          "id, nome, numero_serie, foto_caminho, descricao, categoria_id, preco_venda_centavos, quantidade, data_compra",
        )
        .order("criado_em", { ascending: false })
        .order("id")
        .range(de, ate),
    ),
    // Para funcionários, a função não devolve nada.
    todas<{ produto_id: string; preco_compra_centavos: number }>((de, ate) =>
      supabase().rpc("custos_produtos").order("produto_id").range(de, ate),
    ),
  ]);
  const custo = new Map(custos.map((c) => [c.produto_id, c.preco_compra_centavos]));
  const urls = await urlsDasImagens(linhas.map((p) => p.foto_caminho));
  return linhas.map((p) => ({
    id: p.id,
    nome: p.nome,
    numeroSerie: p.numero_serie ?? undefined,
    foto: p.foto_caminho ? urls.get(p.foto_caminho) : undefined,
    descricao: p.descricao ?? undefined,
    categoriaId: p.categoria_id ?? undefined,
    precoCompraCentavos: custo.get(p.id) ?? null,
    precoVendaCentavos: p.preco_venda_centavos,
    quantidade: p.quantidade,
    dataCompra: p.data_compra,
  }));
}

export async function salvarProduto(d: Omit<Produto, "id">, id?: string) {
  const anterior = id
    ? (await exigir(supabase().from("produtos").select("foto_caminho").eq("id", id).single())).foto_caminho
    : null;
  // data: é uma imagem nova; uma URL é a mesma de antes; vazio é remoção.
  const nova = d.foto?.startsWith("data:") ? await enviarImagem(d.foto, "produto") : undefined;
  const fotoCaminho = nova ?? (d.foto ? anterior : null);
  const linha = {
    nome: d.nome,
    numero_serie: d.numeroSerie ?? null,
    foto_caminho: fotoCaminho,
    descricao: d.descricao ?? null,
    categoria_id: d.categoriaId ?? null,
    preco_compra_centavos: d.precoCompraCentavos,
    preco_venda_centavos: d.precoVendaCentavos,
    quantidade: d.quantidade,
    data_compra: d.dataCompra,
  };
  if (id) await alterar(supabase().from("produtos").update(linha).eq("id", id).select("id"));
  else await executar(supabase().from("produtos").insert(linha));
  if (anterior !== fotoCaminho) await apagarImagem(anterior);
}

export async function excluirProduto(id: string) {
  const { foto_caminho } = await exigir(
    supabase().from("produtos").select("foto_caminho").eq("id", id).single(),
  );
  await alterar(supabase().from("produtos").delete().eq("id", id).select("id"));
  await apagarImagem(foto_caminho);
}

// -------------------------------------------------------------------- Compras

/** Registradas pelo banco no cadastro e na reposição de estoque. Vazio para funcionários. */
export async function listarCompras(): Promise<Compra[]> {
  interface LinhaCompra {
    id: string;
    data: string;
    nome: string;
    quantidade: number;
    custo_unitario_centavos: number;
    produtos: { nome: string } | null;
  }
  const linhas = await todas<LinhaCompra>(
    (de, ate) =>
      supabase()
        .from("compras")
        .select("id, data, nome, quantidade, custo_unitario_centavos, produtos (nome)")
        .order("id")
        .range(de, ate) as unknown as PromiseLike<Resposta<LinhaCompra[]>>,
  );
  return linhas.map((c) => ({
    id: c.id,
    data: c.data,
    // O nome atual do produto; o guardado vale se ele foi excluído.
    nome: c.produtos?.nome ?? c.nome,
    quantidade: c.quantidade,
    custoUnitarioCentavos: c.custo_unitario_centavos,
    valorCentavos: c.quantidade * c.custo_unitario_centavos,
  }));
}

// ------------------------------------------------------------------- Despesas

export async function listarDespesas(): Promise<Despesa[]> {
  const linhas = await todas<{
    id: string;
    nome: string;
    descricao: string;
    valor_centavos: number;
    data: string;
  }>((de, ate) =>
    supabase()
      .from("despesas")
      .select("id, nome, descricao, valor_centavos, data")
      .order("data", { ascending: false })
      .order("id")
      .range(de, ate),
  );
  return linhas.map(({ valor_centavos, ...d }) => ({ ...d, valorCentavos: valor_centavos }));
}
export function salvarDespesa(d: Omit<Despesa, "id">, id?: string) {
  const linha = { nome: d.nome, descricao: d.descricao, valor_centavos: d.valorCentavos, data: d.data };
  return id
    ? alterar(supabase().from("despesas").update(linha).eq("id", id).select("id"))
    : executar(supabase().from("despesas").insert(linha));
}
export const excluirDespesa = (id: string) =>
  alterar(supabase().from("despesas").delete().eq("id", id).select("id"));

// --------------------------------------------------------------------- Vendas

interface LinhaItem {
  id: string;
  posicao: number;
  origem: "catalogo" | "manual";
  produto_id: string | null;
  nome: string;
  descricao: string;
  categoria_id: string | null;
  categoria_nome: string | null;
  preco_venda_centavos: number;
  quantidade: number;
}
interface LinhaDeVenda {
  id: string;
  numero: number;
  vendedor_id: string;
  desconto_centavos: number;
  forma_pagamento: Venda["formaPagamento"];
  taxa_repassada: boolean;
  taxa_centesimos: number;
  data: string;
  cliente: string | null;
  status: Venda["status"];
  usuarios: { nome: string } | null;
  itens_venda: LinhaItem[];
}

const COLUNAS_VENDA = `id, numero, vendedor_id, desconto_centavos, forma_pagamento, taxa_repassada,
  taxa_centesimos, data, cliente, status, usuarios (nome),
  itens_venda (id, posicao, origem, produto_id, nome, descricao, categoria_id, categoria_nome,
    preco_venda_centavos, quantidade)`;

export async function listarVendas(): Promise<Venda[]> {
  const [linhas, custos] = await Promise.all([
    todas<LinhaDeVenda>(
      (de, ate) =>
        supabase()
          .from("vendas")
          .select(COLUNAS_VENDA)
          .order("data", { ascending: false })
          .order("numero", { ascending: false })
          .range(de, ate) as unknown as PromiseLike<Resposta<LinhaDeVenda[]>>,
    ),
    todas<{ item_id: string; preco_compra_centavos: number | null }>((de, ate) =>
      supabase().rpc("custos_itens_venda").order("item_id").range(de, ate),
    ),
  ]);
  const custo = new Map(custos.map((c) => [c.item_id, c.preco_compra_centavos]));
  return linhas.map((v) => ({
    id: v.id,
    numero: v.numero,
    vendedorId: v.vendedor_id,
    vendedorNome: v.usuarios?.nome ?? "—",
    descontoCentavos: v.desconto_centavos,
    formaPagamento: v.forma_pagamento,
    taxaRepassada: v.taxa_repassada,
    taxaCentesimos: v.taxa_centesimos,
    data: v.data,
    cliente: v.cliente ?? undefined,
    status: v.status,
    itens: [...v.itens_venda]
      .sort((a, b) => a.posicao - b.posicao)
      .map((i) => ({
        id: i.id,
        origem: i.origem,
        produtoId: i.produto_id ?? undefined,
        nome: i.nome,
        descricao: i.descricao,
        categoriaId: i.categoria_id ?? undefined,
        categoriaNome: i.categoria_nome ?? undefined,
        precoCompraCentavos: custo.get(i.id) ?? null,
        precoVendaCentavos: i.preco_venda_centavos,
        quantidade: i.quantidade,
      })),
  }));
}

export const registrarVenda = (v: NovaVenda) =>
  executar(
    supabase().rpc("registrar_venda", {
      p_venda: {
        desconto_centavos: v.descontoCentavos,
        forma_pagamento: v.formaPagamento,
        taxa_repassada: v.taxaRepassada,
        taxa_centesimos: v.taxaCentesimos,
        data: v.data,
        cliente: v.cliente ?? null,
        itens: v.itens.map((i) => ({
          origem: i.origem,
          produto_id: i.produtoId ?? null,
          nome: i.nome,
          descricao: i.descricao,
          categoria_id: i.categoriaId ?? null,
          preco_compra_centavos: i.precoCompraCentavos,
          preco_venda_centavos: i.precoVendaCentavos,
          quantidade: i.quantidade,
        })),
      },
    }),
  );
export const cancelarVenda = (id: string) => executar(supabase().rpc("cancelar_venda", { p_venda_id: id }));
export const informarCustoItem = (itemId: string, custoCentavos: number) =>
  executar(supabase().rpc("informar_custo_item", { p_item_id: itemId, p_custo_centavos: custoCentavos }));

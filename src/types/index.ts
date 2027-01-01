export type FormaPagamento = "pix" | "dinheiro" | "debito" | "credito" | "outros";
export type StatusVenda = "concluida" | "cancelada";
export type PerfilUsuario = "administrador" | "funcionario";
export type OrigemItem = "catalogo" | "manual";

export interface Empresa {
  nome: string;
  cnpj: string;
  responsavel?: string;
  email: string;
  logotipo?: string;
}

export interface Usuario {
  id: string;
  nome: string;
  email: string;
  perfil: PerfilUsuario;
  ativo: boolean;
  /** Ainda não passou pela tela de primeiro acesso. */
  senha_provisoria?: boolean;
}

export interface Categoria {
  id: string;
  nome: string;
  descricao: string;
}

export interface Produto {
  id: string;
  nome: string;
  numeroSerie?: string;
  foto?: string;
  descricao?: string;
  categoriaId?: string;
  /** Nulo para funcionários, que não veem o custo. */
  precoCompraCentavos: number | null;
  precoVendaCentavos: number;
  quantidade: number;
  /** Dia da última compra, no formato yyyy-MM-dd. */
  dataCompra?: string;
}

/** Entrada de produtos no estoque, ou item manual comprado para uma venda. */
export interface Compra {
  id: string;
  /** Dia no formato yyyy-MM-dd. */
  data: string;
  nome: string;
  quantidade: number;
  custoUnitarioCentavos: number;
  valorCentavos: number;
  manual?: boolean;
}

export interface Despesa {
  id: string;
  nome: string;
  descricao: string;
  valorCentavos: number;
  /** Dia no formato yyyy-MM-dd. */
  data: string;
}

/** Cópia dos dados do produto no momento da venda. */
export interface ItemVenda {
  id: string;
  origem: OrigemItem;
  produtoId?: string;
  nome: string;
  descricao: string;
  categoriaId?: string;
  categoriaNome?: string;
  /** Nulo para funcionários ou enquanto o custo de um item manual está pendente. */
  precoCompraCentavos: number | null;
  precoVendaCentavos: number;
  quantidade: number;
}

export interface Venda {
  id: string;
  numero: number;
  vendedorId: string;
  vendedorNome: string;
  itens: ItemVenda[];
  descontoCentavos: number;
  formaPagamento: FormaPagamento;
  taxaRepassada: boolean;
  /** Percentual em centésimos: 3,49% = 349. */
  taxaCentesimos: number;
  /** Dia no formato yyyy-MM-dd. */
  data: string;
  cliente?: string;
  status: StatusVenda;
}

export type NovaVenda = Omit<Venda, "id" | "numero" | "vendedorId" | "vendedorNome" | "status" | "itens"> & {
  itens: Omit<ItemVenda, "id" | "categoriaNome">[];
};

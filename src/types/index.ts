export type FormaPagamento = "pix" | "dinheiro" | "debito" | "credito" | "outros";
export type StatusVenda = "concluida" | "cancelada";
export type OrigemItem = "catalogo" | "manual";

export interface Empresa {
  nome: string;
  cnpj: string;
  responsavel?: string;
  email: string;
  logotipo?: string;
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
  precoCompraCentavos: number;
  precoVendaCentavos: number;
  quantidade: number;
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
  precoCompraCentavos: number;
  precoVendaCentavos: number;
  quantidade: number;
}

export interface Venda {
  id: string;
  numero: number;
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

export type NovaVenda = Omit<Venda, "id" | "numero" | "status" | "itens"> & {
  itens: Omit<ItemVenda, "id" | "categoriaNome">[];
};

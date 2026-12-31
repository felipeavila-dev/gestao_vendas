import { hoje, somarDias } from "@/lib/datas";
import type { Categoria, Despesa, Empresa, FormaPagamento, Produto, Usuario, Venda } from "@/types";

export interface BancoMock {
  empresa: Empresa;
  usuarios: Usuario[];
  /** Quem está usando o sistema (login simulado). */
  usuarioAtualId: string;
  categorias: Categoria[];
  produtos: Produto[];
  despesas: Despesa[];
  vendas: Venda[];
}

const usuarios: Usuario[] = [
  { id: "usu-1", nome: "Responsável Exemplo", email: "contato@exemplo.com.br", perfil: "administrador", ativo: true },
  { id: "usu-2", nome: "Ana Souza", email: "ana@exemplo.com.br", perfil: "funcionario", ativo: true },
  { id: "usu-3", nome: "Bruno Lima", email: "bruno@exemplo.com.br", perfil: "funcionario", ativo: false },
];

const categorias: Categoria[] = [
  { id: "cat-1", nome: "Notebooks", descricao: "Notebooks novos e seminovos" },
  { id: "cat-2", nome: "Computadores", descricao: "Desktops montados e peças" },
  { id: "cat-3", nome: "Consoles", descricao: "Videogames de mesa e portáteis" },
  { id: "cat-4", nome: "Acessórios", descricao: "Periféricos, cabos e controles" },
];

// nome, categoria, compra, venda, estoque, número de série, descrição
const linhasProduto: [string, string, number, number, number, string?, string?][] = [
  ["Notebook Lenovo IdeaPad 3", "cat-1", 215000, 289900, 6, "LNV-83920", "Ryzen 5, 8 GB, SSD 256 GB"],
  ["Notebook Dell Inspiron 15", "cat-1", 298000, 379900, 3, "DLL-10473", "Core i5, 16 GB, SSD 512 GB"],
  ["MacBook Air M2", "cat-1", 610000, 739900, 2, "APL-55201", "8 GB, SSD 256 GB"],
  ["PC Gamer Ryzen 5", "cat-2", 345000, 449900, 4, undefined, "RTX 4060, 16 GB, SSD 1 TB"],
  ["Computador para escritório", "cat-2", 142000, 199900, 8, undefined, "Core i3, 8 GB, SSD 240 GB"],
  ["PlayStation 5 Slim", "cat-3", 318000, 379900, 5, "PS5-77120", "Edição com leitor de disco"],
  ["Xbox Series S", "cat-3", 205000, 259900, 1, "XBS-31845", "512 GB"],
  ["Nintendo Switch OLED", "cat-3", 189000, 239900, 0, "NSW-90312", "Modelo branco"],
  ["Controle DualSense", "cat-4", 31000, 44900, 14],
  ["Mouse sem fio Logitech", "cat-4", 7200, 12900, 22],
  ["Teclado mecânico", "cat-4", 16500, 27900, 9, undefined, "Layout ABNT2"],
];
const produtos: Produto[] = linhasProduto.map(
  ([nome, categoriaId, precoCompraCentavos, precoVendaCentavos, quantidade, numeroSerie, descricao], i) => ({
    id: `prod-${i + 1}`,
    nome,
    categoriaId,
    precoCompraCentavos,
    precoVendaCentavos,
    quantidade,
    numeroSerie,
    descricao,
  }),
);

// dias atrás, produtos (índice × quantidade), pagamento, desconto, taxa, repassada, cliente, cancelada
type LinhaVenda = [number, [number, number][], FormaPagamento, number, number, boolean, string?, boolean?];
const linhasVenda: LinhaVenda[] = [
  [0, [[5, 1], [8, 1]], "credito", 10000, 399, false, "Marina Costa"],
  [0, [[9, 2]], "pix", 0, 0, false],
  [1, [[0, 1]], "pix", 9900, 0, false, "João Batista"],
  [2, [[10, 1], [9, 1]], "debito", 0, 149, false],
  [3, [[3, 1]], "credito", 0, 0, true, "Studio Pixel"],
  [4, [[6, 1]], "dinheiro", 5000, 0, false, "Carla Nunes", true],
  [5, [[4, 2]], "pix", 20000, 0, false, "Escritório Lima"],
  [7, [[1, 1]], "credito", 0, 449, false, "Rafael Souza"],
  [9, [[8, 2]], "debito", 0, 149, false],
  [11, [[7, 1]], "pix", 0, 0, false, "Beatriz Alves"],
  [13, [[2, 1]], "credito", 30000, 399, false, "Paulo Mendes"],
  [16, [[9, 1], [10, 1]], "dinheiro", 1000, 0, false],
  [18, [[5, 1]], "pix", 0, 0, false, "Lucas Ferreira"],
  [21, [[0, 2]], "outros", 25000, 0, false, "Colégio Horizonte"],
  [24, [[4, 1]], "debito", 0, 149, false],
  [27, [[6, 1], [8, 1]], "credito", 0, 399, false, "Aline Rocha"],
  [30, [[3, 1]], "pix", 15000, 0, false],
  [34, [[7, 1]], "credito", 0, 399, false, "Diego Martins"],
  [38, [[1, 1], [9, 1]], "pix", 12900, 0, false],
  [43, [[5, 1]], "credito", 0, 0, true, "Fernanda Dias"],
  [49, [[4, 3]], "outros", 40000, 0, false, "Clínica Vida"],
  [55, [[0, 1]], "debito", 0, 149, false],
  [62, [[2, 1]], "pix", 20000, 0, false, "Gustavo Reis"],
  [70, [[10, 2]], "dinheiro", 0, 0, false],
];

const linhasDespesa: [number, string, string, number][] = [
  [1, "Material de embalagem", "Caixas e plástico bolha", 18500],
  [3, "Anúncios", "Campanha em redes sociais", 35000],
  [6, "Internet", "Plano mensal da loja", 14990],
  [10, "Energia elétrica", "Conta da loja", 42780],
  [15, "Aluguel", "Aluguel do ponto comercial", 180000],
  [22, "Frete", "Entrega de fornecedor", 26000],
  [36, "Internet", "Plano mensal da loja", 14990],
  [40, "Energia elétrica", "Conta da loja", 39850],
  [45, "Aluguel", "Aluguel do ponto comercial", 180000],
  [66, "Manutenção", "Conserto do ar-condicionado", 32000],
];

/** Gera dados de teste com datas relativas ao dia atual. */
export function criarBancoMock(dia = hoje()): BancoMock {
  return {
    empresa: {
      nome: "Loja Exemplo",
      cnpj: "11222333000181",
      responsavel: "Responsável Exemplo",
      email: "contato@exemplo.com.br",
    },
    usuarios,
    usuarioAtualId: "usu-1",
    categorias,
    produtos,
    despesas: linhasDespesa.map(([dias, nome, descricao, valorCentavos], i) => ({
      id: `desp-${i + 1}`,
      nome,
      descricao,
      valorCentavos,
      data: somarDias(dia, -dias),
    })),
    vendas: linhasVenda.map(
      ([dias, itens, formaPagamento, descontoCentavos, taxaCentesimos, taxaRepassada, cliente, cancelada], i) => ({
        id: `venda-${i + 1}`,
        numero: linhasVenda.length - i,
        vendedorId: usuarios[i % 3 === 1 ? 1 : 0].id,
        vendedorNome: usuarios[i % 3 === 1 ? 1 : 0].nome,
        itens: itens.map(([indice, quantidade], j) => {
          const p = produtos[indice];
          return {
            id: `venda-${i + 1}-${j + 1}`,
            origem: "catalogo" as const,
            produtoId: p.id,
            nome: p.nome,
            descricao: p.descricao ?? "",
            categoriaId: p.categoriaId,
            categoriaNome: categorias.find((c) => c.id === p.categoriaId)?.nome,
            precoCompraCentavos: p.precoCompraCentavos,
            precoVendaCentavos: p.precoVendaCentavos,
            quantidade,
          };
        }),
        descontoCentavos,
        formaPagamento,
        taxaRepassada,
        taxaCentesimos,
        data: somarDias(dia, -dias),
        cliente,
        status: cancelada ? ("cancelada" as const) : ("concluida" as const),
      }),
    ),
  };
}

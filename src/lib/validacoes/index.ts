import { z } from "zod";

import { descontoMaximoFuncionario, LIMITE_DESCONTO_FUNCIONARIO, usaMaquininha } from "@/lib/calculos/venda";
import { hoje } from "@/lib/datas";
import { cnpjValido } from "./cnpj";

const texto = (mensagem: string) => z.string().trim().min(1, mensagem);
const opcional = z.string().trim().optional();
const dinheiro = (mensagem: string) => z.number({ error: mensagem }).int().min(0, mensagem);
const dinheiroPositivo = (mensagem: string) => z.number({ error: mensagem }).int().min(1, mensagem);
const quantidade = z.number({ error: "Informe a quantidade" }).int().min(1, "A quantidade mínima é 1");
const email = z.string().trim().pipe(z.email("Informe um e-mail válido"));
const data = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Informe a data");
const novaSenha = z.string().min(8, "Use pelo menos 8 caracteres");
const senhasIguais = {
  path: ["confirmacao"],
  message: "As senhas não são iguais",
};

export const loginSchema = z.object({ email, senha: z.string().min(1, "Informe a senha") });
export const recuperarSenhaSchema = z.object({ email });
export const redefinirSenhaSchema = z
  .object({ senha: novaSenha, confirmacao: z.string() })
  .refine((d) => d.senha === d.confirmacao, senhasIguais);

export const cadastroSchema = z
  .object({
    nome: texto("Informe o nome da empresa"),
    cnpj: z.string().refine(cnpjValido, "Informe um CNPJ válido"),
    responsavel: opcional,
    email,
    logotipo: z.string().optional(),
    senha: novaSenha,
    confirmacao: z.string(),
  })
  .refine((d) => d.senha === d.confirmacao, senhasIguais);

export const pessoaSchema = z.object({
  nome: texto("Informe o nome"),
  email,
  perfil: z.enum(["administrador", "funcionario"], { error: "Escolha o perfil" }),
  ativo: z.boolean(),
});

/** No cadastro, o administrador define a senha inicial. */
export const novaPessoaSchema = pessoaSchema
  .extend({ senha: novaSenha, confirmacao: z.string() })
  .refine((d) => d.senha === d.confirmacao, senhasIguais);

export const senhaFuncionarioSchema = redefinirSenhaSchema;

export const categoriaSchema = z.object({
  nome: texto("Informe o nome"),
  descricao: texto("Informe a descrição"),
});

export const despesaSchema = z.object({
  nome: texto("Informe o nome"),
  descricao: texto("Informe a descrição"),
  valorCentavos: dinheiroPositivo("Informe o valor"),
  data,
});

const camposProduto = {
  nome: texto("Informe o nome"),
  numeroSerie: opcional,
  foto: z.string().optional(),
  descricao: opcional,
  categoriaId: z.string().optional(),
  precoCompraCentavos: dinheiro("Informe o preço de compra"),
  precoVendaCentavos: dinheiroPositivo("Informe o preço de venda"),
  dataCompra: data.refine((d) => d <= hoje(), "A data não pode ser futura"),
};
export const produtoSchema = z.object({ ...camposProduto, quantidade });
/** Na edição o estoque pode ser zero, pois as vendas podem ter esgotado o produto. */
export const produtoEdicaoSchema = z.object({
  ...camposProduto,
  quantidade: z.number({ error: "Informe a quantidade" }).int().min(0),
});

type Custo = number | null | undefined;
// O .optional() é necessário: sem ele, o Zod recusa o campo ausente do formulário.
const custoOculto = z
  .unknown()
  .optional()
  .transform(() => null) as unknown as z.ZodType<Custo, Custo>;

const criarItemVendaSchema = (administrador: boolean) =>
  z
    .object({
      origem: z.enum(["catalogo", "manual"]),
      produtoId: z.string().optional(),
      estoqueDisponivel: z.number().optional(),
      nome: texto("Informe o nome"),
      descricao: z.string().trim(),
      categoriaId: z.string().optional(),
      // O funcionário não vê nem informa o custo.
      precoCompraCentavos: administrador
        ? (dinheiro("Informe o preço de compra") as z.ZodType<Custo, Custo>)
        : custoOculto,
      precoVendaCentavos: dinheiroPositivo("Informe o preço de venda"),
      quantidade,
    })
    .superRefine((item, ctx) => {
      if (item.origem === "manual" && !item.descricao) {
        ctx.addIssue({ code: "custom", path: ["descricao"], message: "Informe a descrição" });
      }
      if (item.estoqueDisponivel !== undefined && item.quantidade > item.estoqueDisponivel) {
        ctx.addIssue({
          code: "custom",
          path: ["quantidade"],
          message: `Há ${item.estoqueDisponivel} em estoque`,
        });
      }
    });

export const criarVendaSchema = (administrador: boolean) =>
  z
    .object({
      itens: z.array(criarItemVendaSchema(administrador)).min(1, "Adicione pelo menos um item"),
      descontoCentavos: z.number().int().min(0).nullish(),
      formaPagamento: z.enum(["pix", "dinheiro", "debito", "credito", "outros"], {
        error: "Escolha a forma de pagamento",
      }),
      taxaRepassada: z.boolean(),
      taxaCentesimos: z.number().int().max(10_000, "A taxa máxima é 100%").nullish(),
      data,
      cliente: opcional,
    })
    .superRefine((venda, ctx) => {
      const subtotal = venda.itens.reduce((t, i) => t + i.precoVendaCentavos * i.quantidade, 0);
      if ((venda.descontoCentavos ?? 0) > subtotal) {
        ctx.addIssue({
          code: "custom",
          path: ["descontoCentavos"],
          message: "O desconto não pode ser maior que o subtotal",
        });
      } else if (!administrador && (venda.descontoCentavos ?? 0) > descontoMaximoFuncionario(subtotal)) {
        ctx.addIssue({
          code: "custom",
          path: ["descontoCentavos"],
          message: `O desconto máximo é de ${LIMITE_DESCONTO_FUNCIONARIO}%`,
        });
      }
      if (usaMaquininha(venda.formaPagamento) && !venda.taxaRepassada && venda.taxaCentesimos == null) {
        ctx.addIssue({
          code: "custom",
          path: ["taxaCentesimos"],
          message: "Informe a taxa da maquininha",
        });
      }
    });

export type LoginForm = z.infer<typeof loginSchema>;
export type RecuperarSenhaForm = z.infer<typeof recuperarSenhaSchema>;
export type RedefinirSenhaForm = z.infer<typeof redefinirSenhaSchema>;
export type CadastroForm = z.infer<typeof cadastroSchema>;
export type PessoaForm = z.infer<typeof pessoaSchema>;
export type NovaPessoaForm = z.infer<typeof novaPessoaSchema>;
export type CategoriaForm = z.infer<typeof categoriaSchema>;
export type DespesaForm = z.infer<typeof despesaSchema>;
export type ProdutoForm = z.infer<typeof produtoSchema>;
export type VendaForm = z.infer<ReturnType<typeof criarVendaSchema>>;

import type { FormaPagamento, PerfilUsuario } from "@/types";

const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const moedaCompacta = new Intl.NumberFormat("pt-BR", {
  notation: "compact",
  maximumFractionDigits: 1,
});
const decimal = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const percentual = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

export const formatarMoeda = (centavos: number) => moeda.format(centavos / 100);
export const formatarMoedaCompacta = (centavos: number) => moedaCompacta.format(centavos / 100);
/** Inteiro com duas casas implícitas: 349 vira "3,49". */
export const formatarDecimal = (valor: number) => decimal.format(valor / 100);
export const formatarPercentual = (valor: number | null) =>
  valor === null ? "—" : `${percentual.format(valor)}%`;

/** Recebe yyyy-MM-dd e devolve dd/MM/yyyy, sem passar por fuso horário. */
export const formatarData = (data: string) => data.split("-").reverse().join("/");

export function formatarCnpj(cnpj: string) {
  const c = cnpj.toUpperCase().replace(/[^0-9A-Z]/g, "").slice(0, 14);
  return [
    c.slice(0, 2),
    c.length > 2 ? `.${c.slice(2, 5)}` : "",
    c.length > 5 ? `.${c.slice(5, 8)}` : "",
    c.length > 8 ? `/${c.slice(8, 12)}` : "",
    c.length > 12 ? `-${c.slice(12)}` : "",
  ].join("");
}

/** Remove acentos e caixa para buscas. */
export const normalizar = (texto: string) =>
  texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export const rotuloPerfil = (perfil: PerfilUsuario) =>
  perfil === "administrador" ? "Administrador" : "Funcionário";

export const FORMAS_PAGAMENTO: { valor: FormaPagamento; rotulo: string }[] = [
  { valor: "pix", rotulo: "Pix" },
  { valor: "dinheiro", rotulo: "Dinheiro" },
  { valor: "debito", rotulo: "Débito" },
  { valor: "credito", rotulo: "Crédito" },
  { valor: "outros", rotulo: "Outros" },
];
export const rotuloPagamento = (forma: FormaPagamento) =>
  FORMAS_PAGAMENTO.find((f) => f.valor === forma)!.rotulo;

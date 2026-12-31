import { addDays, format, parseISO } from "date-fns";

const formatoDia = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Sao_Paulo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Dia atual no fuso de São Paulo, em yyyy-MM-dd. */
export const hoje = (agora = new Date()) => formatoDia.format(agora);
export const somarDias = (data: string, dias: number) =>
  format(addDays(parseISO(data), dias), "yyyy-MM-dd");

export interface Periodo {
  inicio: string;
  fim: string;
}
export type TipoPeriodo = "hoje" | "7dias" | "mes" | "personalizado";

export const mesAtual = (dia = hoje()): Periodo => ({
  inicio: `${dia.slice(0, 7)}-01`,
  fim: format(new Date(Number(dia.slice(0, 4)), Number(dia.slice(5, 7)), 0), "yyyy-MM-dd"),
});

export function periodoPredefinido(
  tipo: Exclude<TipoPeriodo, "personalizado">,
  dia = hoje(),
): Periodo {
  if (tipo === "hoje") return { inicio: dia, fim: dia };
  if (tipo === "7dias") return { inicio: somarDias(dia, -6), fim: dia };
  return mesAtual(dia);
}

export const dentroDoPeriodo = (data: string, { inicio, fim }: Periodo) =>
  data >= inicio && data <= fim;

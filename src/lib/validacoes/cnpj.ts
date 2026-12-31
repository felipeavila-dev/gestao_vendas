const PESOS = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

export const limparCnpj = (cnpj: string) => cnpj.toUpperCase().replace(/[^0-9A-Z]/g, "");

function digito(base: string) {
  const pesos = PESOS.slice(PESOS.length - base.length);
  const soma = [...base].reduce((t, c, i) => t + (c.charCodeAt(0) - 48) * pesos[i], 0);
  const resto = soma % 11;
  return resto < 2 ? 0 : 11 - resto;
}

/** Aceita o CNPJ numérico e o alfanumérico, com ou sem máscara. */
export function cnpjValido(cnpj: string) {
  const c = limparCnpj(cnpj);
  if (!/^[0-9A-Z]{12}\d{2}$/.test(c) || /^(.)\1+$/.test(c)) return false;
  const primeiro = digito(c.slice(0, 12));
  const segundo = digito(c.slice(0, 12) + primeiro);
  return c.endsWith(`${primeiro}${segundo}`);
}

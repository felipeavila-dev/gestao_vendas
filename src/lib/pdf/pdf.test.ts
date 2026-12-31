import { expect, it } from "vitest";

import { montarRelatorio } from "@/lib/calculos/relatorio";
import { criarBancoMock } from "@/lib/mocks";
import { montarComprovante } from "./comprovante";
import { montarRelatorioPdf } from "./relatorio";

const banco = criarBancoMock("2026-12-31");
const periodo = { inicio: "2026-12-01", fim: "2026-12-31" };
const relatorio = montarRelatorio({ ...banco, periodo });

it("o comprovante não revela custo, taxa nem lucro", async () => {
  const venda = banco.vendas[0]; // crédito, com taxa e desconto
  const texto = (await montarComprovante(venda, banco.empresa)).output();
  for (const esperado of ["Loja Exemplo", "11.222.333/0001-81", "Marina Costa", "4.148,00", "100,00"]) {
    expect(texto).toContain(esperado);
  }
  // custo 3.490,00, taxa 165,51, lucro 492,49
  expect(texto).not.toMatch(/custo|lucro|taxa|3\.180,00|3\.490,00|165,51|492,49/i);
});

it("não gera comprovante de venda cancelada", async () => {
  const cancelada = banco.vendas.find((v) => v.status === "cancelada")!;
  await expect(montarComprovante(cancelada, banco.empresa)).rejects.toThrow();
});

it("o PDF do relatório mostra só o que se aplica ao tipo", async () => {
  const texto = async (tipo: "completo" | "vendas" | "despesas") =>
    (await montarRelatorioPdf({ tipo, relatorio, periodo, empresa: banco.empresa, mostrarLucro: true })).output();
  const [completo, vendas, despesas] = await Promise.all([texto("completo"), texto("vendas"), texto("despesas")]);
  expect(completo).toMatch(/49\.247,00[^]*6\.436,09[^]*Marina Costa[^]*Aluguel/);
  expect(vendas).not.toContain("Aluguel");
  expect(despesas).toContain("Aluguel");
  expect(despesas).not.toMatch(/Marina Costa|49\.247,00/);
});

it("o PDF do funcionário não mostra lucro", async () => {
  const doc = await montarRelatorioPdf({
    tipo: "vendas", relatorio, periodo, empresa: banco.empresa, vendedor: "Ana Souza", mostrarLucro: false,
  });
  expect(doc.output()).toContain("Vendedor: Ana Souza");
  expect(doc.output()).not.toMatch(/lucro|preju|492,49/i);
});

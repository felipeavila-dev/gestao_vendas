import type { Metadata } from "next";

import { TelaVendas } from "@/components/vendas/tela-vendas";

export const metadata: Metadata = { title: "Vendas" };

export default function Pagina() {
  return <TelaVendas />;
}

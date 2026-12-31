import type { Metadata } from "next";

import { TelaProdutos } from "@/components/produtos/tela-produtos";

export const metadata: Metadata = { title: "Produtos" };

export default function Pagina() {
  return <TelaProdutos />;
}

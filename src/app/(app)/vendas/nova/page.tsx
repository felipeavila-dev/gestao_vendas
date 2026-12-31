import type { Metadata } from "next";

import { TelaNovaVenda } from "@/components/vendas/tela-nova-venda";

export const metadata: Metadata = { title: "Nova venda" };

export default function Pagina() {
  return <TelaNovaVenda />;
}

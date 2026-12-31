import type { Metadata } from "next";

import { TelaDespesas } from "@/components/despesas/tela-despesas";

export const metadata: Metadata = { title: "Despesas" };

export default function Pagina() {
  return <TelaDespesas />;
}

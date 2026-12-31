import type { Metadata } from "next";

import { TelaCategorias } from "@/components/categorias/tela-categorias";

export const metadata: Metadata = { title: "Categorias" };

export default function Pagina() {
  return <TelaCategorias />;
}

import type { Metadata } from "next";

import { TelaPerfil } from "@/components/perfil/tela-perfil";

export const metadata: Metadata = { title: "Perfil" };

export default function Pagina() {
  return <TelaPerfil />;
}

import type { Metadata } from "next";

import { FormularioLogin } from "@/components/auth/formularios";

export const metadata: Metadata = { title: "Entrar" };

export default function Pagina() {
  return <FormularioLogin />;
}

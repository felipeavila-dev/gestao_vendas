import type { Metadata } from "next";

import { FormularioRedefinirSenha } from "@/components/auth/formularios";

export const metadata: Metadata = { title: "Nova senha" };

export default function Pagina() {
  return <FormularioRedefinirSenha />;
}

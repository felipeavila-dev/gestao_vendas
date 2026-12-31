import type { Metadata } from "next";

import { FormularioRecuperarSenha } from "@/components/auth/formularios";

export const metadata: Metadata = { title: "Recuperar senha" };

export default function Pagina() {
  return <FormularioRecuperarSenha />;
}

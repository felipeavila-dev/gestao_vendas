import type { Metadata } from "next";

import { FormularioCadastro } from "@/components/auth/formularios";

export const metadata: Metadata = { title: "Criar conta" };

export default function Pagina() {
  return <FormularioCadastro />;
}

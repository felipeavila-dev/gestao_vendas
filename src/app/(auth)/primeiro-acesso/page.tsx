import type { Metadata } from "next";

import { FormularioPrimeiroAcesso } from "@/components/auth/formularios";

export const metadata: Metadata = { title: "Primeiro acesso" };

export default function PaginaPrimeiroAcesso() {
  return <FormularioPrimeiroAcesso />;
}

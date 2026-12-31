import type { Metadata } from "next";

import { TelaDashboard } from "@/components/dashboard/tela-dashboard";

export const metadata: Metadata = { title: "Início" };

export default function Pagina() {
  return <TelaDashboard />;
}

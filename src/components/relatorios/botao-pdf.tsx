"use client";

import { FileDown } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { baixarArquivo } from "@/lib/baixar-arquivo";
import { obterEmpresa } from "@/lib/dados";
import type { OpcoesRelatorio } from "@/lib/pdf/relatorio";

export function BotaoPdf(opcoes: Omit<OpcoesRelatorio, "empresa">) {
  const [gerando, setGerando] = useState(false);

  async function gerar() {
    setGerando(true);
    try {
      const [empresa, { gerarRelatorioPdf }] = await Promise.all([
        obterEmpresa(),
        import("@/lib/pdf/relatorio"),
      ]);
      baixarArquivo(await gerarRelatorioPdf({ ...opcoes, empresa }));
      toast.success("PDF gerado");
    } catch {
      toast.error("Não foi possível gerar o PDF. Tente novamente.");
    } finally {
      setGerando(false);
    }
  }

  return (
    <Button variant="outline" disabled={gerando} onClick={gerar}>
      <FileDown /> {gerando ? "Gerando…" : "Gerar PDF"}
    </Button>
  );
}

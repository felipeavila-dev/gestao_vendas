"use client";

import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { mensagemDeErro } from "@/lib/dados";

/** O conteúdo só existe com o diálogo aberto, então cada abertura começa com valores novos. */
export function DialogoFormulario({
  aberto,
  aoFechar,
  titulo,
  children,
}: {
  aberto: boolean;
  aoFechar: () => void;
  titulo: string;
  children: React.ReactNode;
}) {
  return (
    <Dialog open={aberto} onOpenChange={(a) => !a && aoFechar()}>
      <DialogContent className="sm:max-w-lg" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{titulo}</DialogTitle>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

export function RodapeFormulario({ enviando, aoFechar }: { enviando: boolean; aoFechar: () => void }) {
  return (
    <DialogFooter>
      <Button type="button" variant="outline" onClick={aoFechar}>
        Voltar
      </Button>
      <Button type="submit" disabled={enviando}>
        {enviando ? "Salvando…" : "Salvar"}
      </Button>
    </DialogFooter>
  );
}

export async function salvarComAviso(
  acao: () => Promise<unknown>,
  sucesso: string,
  aoConcluir: () => void,
) {
  try {
    await acao();
    toast.success(sucesso);
    aoConcluir();
  } catch (erro) {
    toast.error(mensagemDeErro(erro));
  }
}

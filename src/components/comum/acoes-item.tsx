"use client";

import { Pencil, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";

export function AcoesItem({
  nome,
  aoEditar,
  aoExcluir,
}: {
  nome: string;
  aoEditar: () => void;
  aoExcluir: () => void;
}) {
  return (
    <div className="flex shrink-0 justify-end gap-1">
      <Button variant="ghost" size="icon-sm" aria-label={`Editar ${nome}`} onClick={aoEditar}>
        <Pencil />
      </Button>
      <Button variant="ghost" size="icon-sm" aria-label={`Excluir ${nome}`} onClick={aoExcluir}>
        <Trash2 />
      </Button>
    </div>
  );
}

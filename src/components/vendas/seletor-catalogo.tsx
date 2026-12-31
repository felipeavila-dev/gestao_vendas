"use client";

import { useState } from "react";

import { CampoBusca } from "@/components/comum/campos";
import { Miniatura } from "@/components/produtos/miniatura";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatarMoeda, normalizar } from "@/lib/formatos";
import type { Produto } from "@/types";

export function SeletorCatalogo({
  aberto,
  aoFechar,
  produtos,
  aoEscolher,
}: {
  aberto: boolean;
  aoFechar: () => void;
  produtos: Produto[];
  aoEscolher: (produto: Produto) => void;
}) {
  return (
    <Dialog open={aberto} onOpenChange={(a) => !a && aoFechar()}>
      <DialogContent className="grid-rows-[auto_minmax(0,1fr)] sm:max-w-lg" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>Escolha um produto</DialogTitle>
        </DialogHeader>
        <Lista produtos={produtos} aoEscolher={aoEscolher} />
      </DialogContent>
    </Dialog>
  );
}

function Lista({ produtos, aoEscolher }: { produtos: Produto[]; aoEscolher: (p: Produto) => void }) {
  const [busca, setBusca] = useState("");
  const filtrados = produtos.filter((p) =>
    normalizar(`${p.nome} ${p.numeroSerie ?? ""}`).includes(normalizar(busca)),
  );
  return (
    <div className="flex min-h-0 flex-col gap-3">
      <CampoBusca value={busca} onChange={setBusca} placeholder="Buscar produto" />
      <ul className="-mx-2 h-96 min-h-0 overflow-y-auto">
        {filtrados.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              disabled={p.quantidade === 0}
              onClick={() => aoEscolher(p)}
              className="flex w-full items-center gap-3 rounded-lg p-2 text-left outline-none hover:bg-muted focus-visible:bg-muted disabled:opacity-50 disabled:hover:bg-transparent"
            >
              <Miniatura foto={p.foto} />
              <span className="min-w-0 flex-1">
                <span className="block font-medium break-words">{p.nome}</span>
                <span className="text-xs text-muted-foreground">
                  {p.quantidade ? `${p.quantidade} em estoque` : "Sem estoque"}
                </span>
              </span>
              <span className="whitespace-nowrap tabular-nums">{formatarMoeda(p.precoVendaCentavos)}</span>
            </button>
          </li>
        ))}
        {!filtrados.length && (
          <li className="py-10 text-center text-muted-foreground">Nenhum produto encontrado.</li>
        )}
      </ul>
    </div>
  );
}

"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

export interface Coluna<T> {
  titulo: string;
  celula: (item: T) => React.ReactNode;
  /** Alinha à direita, para valores e ações. */
  direita?: boolean;
}

const POR_PAGINA = 20;

/** Tabela em telas grandes; cards no celular e no tablet. */
export function Listagem<T extends { id: string }>({
  itens,
  colunas,
  cartao,
}: {
  itens: T[];
  colunas: Coluna<T>[];
  cartao: (item: T) => React.ReactNode;
}) {
  const [limite, setLimite] = useState(POR_PAGINA);
  const visiveis = itens.slice(0, limite);
  return (
    <>
      <ul className="space-y-2.5 lg:hidden">
        {visiveis.map((item) => (
          <li key={item.id} className="rounded-xl border bg-card p-3.5 text-sm">
            {cartao(item)}
          </li>
        ))}
      </ul>
      <div className="hidden overflow-hidden rounded-xl border bg-card lg:block">
        <Table>
          <TableHeader>
            <TableRow>
              {colunas.map((c) => (
                <TableHead key={c.titulo} className={cn("px-4", c.direita && "text-right")}>
                  {c.titulo}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {visiveis.map((item) => (
              <TableRow key={item.id}>
                {colunas.map((c) => (
                  <TableCell
                    key={c.titulo}
                    className={cn("px-4 py-2.5", c.direita ? "text-right tabular-nums" : "whitespace-normal")}
                  >
                    {c.celula(item)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {itens.length > limite && (
        <div className="mt-4 text-center">
          <Button variant="outline" onClick={() => setLimite((l) => l + POR_PAGINA)}>
            Mostrar mais ({itens.length - limite})
          </Button>
        </div>
      )}
    </>
  );
}

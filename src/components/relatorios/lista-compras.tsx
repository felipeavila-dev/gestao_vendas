import { Listagem } from "@/components/comum/listagem";
import { formatarData, formatarMoeda } from "@/lib/formatos";
import type { Compra } from "@/types";

const origem = (c: Compra) => (c.manual ? "Item manual" : "Estoque");

export function ListaCompras({ compras }: { compras: Compra[] }) {
  return (
    <Listagem
      itens={compras}
      colunas={[
        { titulo: "Data", celula: (c) => <span className="tabular-nums">{formatarData(c.data)}</span> },
        { titulo: "Produto", celula: (c) => <span className="font-medium">{c.nome}</span> },
        { titulo: "Origem", celula: (c) => <span className="text-muted-foreground">{origem(c)}</span> },
        { titulo: "Quantidade", direita: true, celula: (c) => c.quantidade },
        { titulo: "Custo unitário", direita: true, celula: (c) => formatarMoeda(c.custoUnitarioCentavos) },
        { titulo: "Total", direita: true, celula: (c) => formatarMoeda(c.valorCentavos) },
      ]}
      cartao={(c) => (
        <>
          <div className="flex justify-between gap-3 font-medium">
            <p className="min-w-0 break-words">{c.nome}</p>
            <p className="whitespace-nowrap">{formatarMoeda(c.valorCentavos)}</p>
          </div>
          <p className="mt-1 text-muted-foreground">
            {c.quantidade} × {formatarMoeda(c.custoUnitarioCentavos)}
          </p>
          <p className="text-xs text-muted-foreground">
            {formatarData(c.data)} · {origem(c)}
          </p>
        </>
      )}
    />
  );
}

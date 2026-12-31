import { Listagem, type Coluna } from "@/components/comum/listagem";
import { formatarData, formatarMoeda } from "@/lib/formatos";
import type { Despesa } from "@/types";

export function ListaDespesas({
  despesas,
  acoes,
}: {
  despesas: Despesa[];
  acoes?: (despesa: Despesa) => React.ReactNode;
}) {
  const colunas: Coluna<Despesa>[] = [
    { titulo: "Data", celula: (d) => <span className="tabular-nums">{formatarData(d.data)}</span> },
    { titulo: "Nome", celula: (d) => <span className="font-medium">{d.nome}</span> },
    { titulo: "Descrição", celula: (d) => <span className="text-muted-foreground">{d.descricao}</span> },
    { titulo: "Valor", direita: true, celula: (d) => formatarMoeda(d.valorCentavos) },
  ];
  if (acoes) colunas.push({ titulo: "Ações", direita: true, celula: acoes });
  return (
    <Listagem
      itens={despesas}
      colunas={colunas}
      cartao={(d) => (
        <>
          <div className="flex justify-between gap-3">
            <p className="min-w-0 font-medium break-words">{d.nome}</p>
            <p className="font-medium whitespace-nowrap">{formatarMoeda(d.valorCentavos)}</p>
          </div>
          <div className="mt-1 flex items-end justify-between gap-2 text-muted-foreground">
            <div className="min-w-0">
              <p className="break-words">{d.descricao}</p>
              <p className="text-xs">{formatarData(d.data)}</p>
            </div>
            {acoes?.(d)}
          </div>
        </>
      )}
    />
  );
}

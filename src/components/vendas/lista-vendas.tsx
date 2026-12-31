"use client";

import { ReceiptText } from "lucide-react";
import { useState } from "react";

import { Confirmacao } from "@/components/comum/confirmacao";
import { Listagem } from "@/components/comum/listagem";
import { ValorLucro } from "@/components/comum/valores";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { LinhaVenda } from "@/lib/calculos/relatorio";
import { calcularVenda, usaMaquininha } from "@/lib/calculos/venda";
import { cancelarVenda } from "@/lib/dados";
import { formatarData, formatarDecimal, formatarMoeda, formatarPercentual, rotuloPagamento } from "@/lib/formatos";
import { cn } from "@/lib/utils";
import type { Venda } from "@/types";
import { DialogoComprovante } from "./dialogo-comprovante";

const resumoItens = ({ itens }: Venda) =>
  itens.length === 1
    ? `${itens[0].quantidade > 1 ? `${itens[0].quantidade}× ` : ""}${itens[0].nome}`
    : `${itens[0].nome} + ${itens.length - 1} ${itens.length === 2 ? "item" : "itens"}`;

const Cancelada = () => <Badge variant="secondary">Cancelada</Badge>;

/** Lista de vendas com detalhes, comprovante e cancelamento. */
export function ListaVendas({ linhas }: { linhas: LinhaVenda[] }) {
  const [abertaId, setAbertaId] = useState<string>();
  const [cancelando, setCancelando] = useState<Venda>();
  const [comprovante, setComprovante] = useState<Venda>();
  const aberta = linhas.find((l) => l.venda.id === abertaId)?.venda;
  const itens = linhas.map((l) => ({ ...l, id: l.venda.id }));
  const acoes = (v: Venda) => (
    <div className="flex shrink-0 justify-end gap-2">
      {v.status !== "cancelada" && (
        <Button
          variant="outline"
          size="sm"
          className="h-9 md:h-8"
          title="Comprovante"
          aria-label={`Comprovante da venda ${v.numero}`}
          onClick={() => setComprovante(v)}
        >
          <ReceiptText />
          {/* Entre lg e xl a tabela é estreita: só o ícone. */}
          <span className="lg:max-xl:hidden">Comprovante</span>
        </Button>
      )}
      <Button variant="outline" size="sm" className="h-9 md:h-8" aria-label={`Ver venda ${v.numero}`} onClick={() => setAbertaId(v.id)}>
        Ver
      </Button>
    </div>
  );
  const lucro = ({ venda, valores }: LinhaVenda) =>
    venda.status === "cancelada" ? <Cancelada /> : <ValorLucro centavos={valores.lucro} />;
  const total = ({ venda, valores }: LinhaVenda) => (
    <span className={cn(venda.status === "cancelada" && "text-muted-foreground line-through")}>
      {formatarMoeda(valores.total)}
    </span>
  );

  return (
    <>
      <Listagem
        itens={itens}
        colunas={[
          { titulo: "Data", celula: (l) => <span className="tabular-nums">{formatarData(l.venda.data)}</span> },
          {
            titulo: "Venda",
            celula: (l) => (
              <>
                <p className="font-medium">{resumoItens(l.venda)}</p>
                <p className="text-xs text-muted-foreground">
                  Nº {l.venda.numero}
                  {l.venda.cliente && ` · ${l.venda.cliente}`}
                </p>
              </>
            ),
          },
          { titulo: "Pagamento", celula: (l) => rotuloPagamento(l.venda.formaPagamento) },
          { titulo: "Total", direita: true, celula: total },
          { titulo: "Lucro", direita: true, celula: lucro },
          { titulo: "Ações", direita: true, celula: (l) => acoes(l.venda) },
        ]}
        cartao={(l) => (
          <>
            <div className="flex justify-between gap-3 font-medium">
              <p className="min-w-0 break-words">{resumoItens(l.venda)}</p>
              <p className="whitespace-nowrap">{total(l)}</p>
            </div>
            <div className="mt-1">
              <div className="min-w-0 text-xs text-muted-foreground">
                <p>
                  {formatarData(l.venda.data)} · {rotuloPagamento(l.venda.formaPagamento)}
                </p>
                {l.venda.cliente && <p className="truncate">{l.venda.cliente}</p>}
              </div>
              <div className="mt-2 flex items-center justify-between gap-2">
                {lucro(l)}
                {acoes(l.venda)}
              </div>
            </div>
          </>
        )}
      />
      <Dialog open={Boolean(aberta)} onOpenChange={(a) => !a && setAbertaId(undefined)}>
        <DialogContent className="sm:max-w-lg">
          {aberta && <DetalheVenda venda={aberta} aoCancelar={() => setCancelando(aberta)} />}
        </DialogContent>
      </Dialog>
      <DialogoComprovante venda={comprovante} aoFechar={() => setComprovante(undefined)} />
      <Confirmacao
        aberto={Boolean(cancelando)}
        aoFechar={() => setCancelando(undefined)}
        titulo={`Cancelar a venda nº ${cancelando?.numero ?? ""}?`}
        descricao="Os itens do catálogo voltam ao estoque e a venda sai dos totais. Não é possível desfazer."
        acao="Cancelar venda"
        sucesso="Venda cancelada"
        aoConfirmar={() => cancelarVenda(cancelando!.id)}
      />
    </>
  );
}

function DetalheVenda({ venda, aoCancelar }: { venda: Venda; aoCancelar: () => void }) {
  const valores = calcularVenda(venda);
  const cancelada = venda.status === "cancelada";
  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          Venda nº {venda.numero} {cancelada && <Cancelada />}
        </DialogTitle>
        <DialogDescription>
          {formatarData(venda.data)} · {rotuloPagamento(venda.formaPagamento)}
          {venda.cliente && ` · ${venda.cliente}`}
        </DialogDescription>
      </DialogHeader>
      <ul className="divide-y rounded-lg border">
        {venda.itens.map((i) => (
          <li key={i.id} className="flex justify-between gap-3 p-3">
            <div className="min-w-0">
              <p className="font-medium break-words">{i.nome}</p>
              <p className="text-xs break-words text-muted-foreground">
                {i.quantidade} × {formatarMoeda(i.precoVendaCentavos)}
                {i.categoriaNome && ` · ${i.categoriaNome}`}
              </p>
              {i.descricao && <p className="text-xs break-words text-muted-foreground">{i.descricao}</p>}
            </div>
            <p className="whitespace-nowrap tabular-nums">{formatarMoeda(i.precoVendaCentavos * i.quantidade)}</p>
          </li>
        ))}
      </ul>
      <ResumoValores
        valores={valores}
        rotuloTaxa={
          !usaMaquininha(venda.formaPagamento)
            ? undefined
            : venda.taxaRepassada
              ? "Taxa da maquininha (repassada)"
              : `Taxa da maquininha (${formatarDecimal(venda.taxaCentesimos)}%)`
        }
      />
      {!cancelada && (
        <Button variant="destructive" onClick={aoCancelar}>
          Cancelar venda
        </Button>
      )}
    </>
  );
}

export function ResumoValores({
  valores,
  rotuloTaxa,
}: {
  valores: ReturnType<typeof calcularVenda>;
  rotuloTaxa?: string;
}) {
  const negativo = (v: number) => (v ? `− ${formatarMoeda(v)}` : formatarMoeda(0));
  const linhas: [string, string][] = [
    ["Subtotal", formatarMoeda(valores.subtotal)],
    ["Desconto", negativo(valores.desconto)],
  ];
  const custos: [string, string][] = [["Custo dos itens", negativo(valores.custo)]];
  if (rotuloTaxa) custos.push([rotuloTaxa, negativo(valores.taxa)]);
  const renderizar = ([rotulo, valor]: [string, string]) => (
    <div key={rotulo} className="flex justify-between gap-3 text-muted-foreground">
      <dt>{rotulo}</dt>
      <dd className="whitespace-nowrap tabular-nums">{valor}</dd>
    </div>
  );
  return (
    <dl className="space-y-2 text-sm">
      {linhas.map(renderizar)}
      <div className="flex justify-between gap-3 border-t pt-2 text-base font-semibold">
        <dt>Total</dt>
        <dd className="tabular-nums">{formatarMoeda(valores.total)}</dd>
      </div>
      {custos.map(renderizar)}
      <div className="flex justify-between gap-3 border-t pt-2 font-semibold">
        <dt>{valores.lucro < 0 ? "Prejuízo" : "Lucro"}</dt>
        <dd className="text-right tabular-nums">
          <ValorLucro centavos={valores.lucro} />{" "}
          <span className="font-normal text-muted-foreground">({formatarPercentual(valores.lucroPercentual)})</span>
        </dd>
      </div>
    </dl>
  );
}

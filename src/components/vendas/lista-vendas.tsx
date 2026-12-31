"use client";

import { ReceiptText, TriangleAlert } from "lucide-react";
import { useState } from "react";

import { Confirmacao } from "@/components/comum/confirmacao";
import { Listagem } from "@/components/comum/listagem";
import { ValorLucro } from "@/components/comum/valores";
import { useSessao } from "@/components/layout/sessao";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { LinhaVenda } from "@/lib/calculos/relatorio";
import { calcularVenda, usaMaquininha } from "@/lib/calculos/venda";
import { cancelarVenda } from "@/lib/dados";
import {
  formatarData,
  formatarDecimal,
  formatarMoeda,
  formatarPercentual,
  rotuloPagamento,
} from "@/lib/formatos";
import { cn } from "@/lib/utils";
import type { Venda } from "@/types";
import { InformarCusto } from "./informar-custo";
import { DialogoComprovante } from "./dialogo-comprovante";

const resumoItens = ({ itens }: Venda) =>
  itens.length === 1
    ? `${itens[0].quantidade > 1 ? `${itens[0].quantidade}× ` : ""}${itens[0].nome}`
    : `${itens[0].nome} + ${itens.length - 1} ${itens.length === 2 ? "item" : "itens"}`;

const Cancelada = () => <Badge variant="secondary">Cancelada</Badge>;
const CustoPendente = () => (
  <Badge variant="outline" className="text-warning">
    <TriangleAlert aria-hidden /> Custo pendente
  </Badge>
);

/** Lista de vendas com detalhes, comprovante e cancelamento. */
export function ListaVendas({ linhas }: { linhas: LinhaVenda[] }) {
  const { administrador } = useSessao();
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
      <Button
        variant="outline"
        size="sm"
        className="h-9 md:h-8"
        aria-label={`Ver venda ${v.numero}`}
        onClick={() => setAbertaId(v.id)}
      >
        Ver
      </Button>
    </div>
  );
  const situacao = ({ venda, valores }: LinhaVenda) => {
    if (venda.status === "cancelada") return <Cancelada />;
    if (!administrador) return <Badge variant="outline">Concluída</Badge>;
    return valores.lucro === null ? <CustoPendente /> : <ValorLucro centavos={valores.lucro} />;
  };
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
          {
            titulo: "Data",
            celula: (l) => <span className="tabular-nums">{formatarData(l.venda.data)}</span>,
          },
          {
            titulo: "Venda",
            celula: (l) => (
              <>
                <p className="font-medium">{resumoItens(l.venda)}</p>
                <p className="text-xs text-muted-foreground">
                  Nº {l.venda.numero}
                  {l.venda.cliente && ` · ${l.venda.cliente}`}
                </p>
                {administrador && (
                  <p className="text-xs text-muted-foreground">Vendedor: {l.venda.vendedorNome}</p>
                )}
              </>
            ),
          },
          { titulo: "Pagamento", celula: (l) => rotuloPagamento(l.venda.formaPagamento) },
          { titulo: "Total", direita: true, celula: total },
          { titulo: administrador ? "Lucro" : "Situação", direita: true, celula: situacao },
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
                {administrador && <p className="truncate">Vendedor: {l.venda.vendedorNome}</p>}
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                {situacao(l)}
                {acoes(l.venda)}
              </div>
            </div>
          </>
        )}
      />
      <Dialog open={Boolean(aberta)} onOpenChange={(a) => !a && setAbertaId(undefined)}>
        <DialogContent className="sm:max-w-lg">
          {aberta && (
            <DetalheVenda
              administrador={administrador}
              venda={aberta}
              aoCancelar={administrador ? () => setCancelando(aberta) : undefined}
            />
          )}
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

function DetalheVenda({
  venda,
  administrador,
  aoCancelar,
}: {
  venda: Venda;
  administrador: boolean;
  aoCancelar?: () => void;
}) {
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
          <span className="block">Vendedor: {venda.vendedorNome}</span>
        </DialogDescription>
      </DialogHeader>
      <ul className="divide-y rounded-lg border">
        {venda.itens.map((i) => (
          <li key={i.id} className="p-3">
            <div className="flex justify-between gap-3">
              <div className="min-w-0">
                <p className="font-medium break-words">{i.nome}</p>
                <p className="text-xs break-words text-muted-foreground">
                  {i.quantidade} × {formatarMoeda(i.precoVendaCentavos)}
                  {i.categoriaNome && ` · ${i.categoriaNome}`}
                </p>
                {i.descricao && <p className="text-xs break-words text-muted-foreground">{i.descricao}</p>}
              </div>
              <p className="whitespace-nowrap tabular-nums">
                {formatarMoeda(i.precoVendaCentavos * i.quantidade)}
              </p>
            </div>
            {administrador && !cancelada && i.precoCompraCentavos === null && <InformarCusto itemId={i.id} />}
          </li>
        ))}
      </ul>
      <ResumoValores
        valores={valores}
        mostrarLucro={administrador}
        rotuloTaxa={
          !usaMaquininha(venda.formaPagamento)
            ? undefined
            : venda.taxaRepassada
              ? "Taxa da maquininha (repassada)"
              : `Taxa da maquininha (${formatarDecimal(venda.taxaCentesimos)}%)`
        }
      />
      {!cancelada && aoCancelar && (
        <Button variant="destructive" onClick={aoCancelar}>
          Cancelar venda
        </Button>
      )}
    </>
  );
}

export function ResumoValores({
  valores,
  mostrarLucro,
  rotuloTaxa,
}: {
  valores: ReturnType<typeof calcularVenda>;
  mostrarLucro: boolean;
  rotuloTaxa?: string;
}) {
  const negativo = (v: number) => (v ? `− ${formatarMoeda(v)}` : formatarMoeda(0));
  const linhas: [string, string][] = [
    ["Subtotal", formatarMoeda(valores.subtotal)],
    ["Desconto", negativo(valores.desconto)],
  ];
  const custos: [string, string][] = [
    ["Custo dos itens", valores.custo === null ? "Pendente" : negativo(valores.custo)],
  ];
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
      {mostrarLucro && custos.map(renderizar)}
      {mostrarLucro && (
        <div className="flex justify-between gap-3 border-t pt-2 font-semibold">
          <dt>{valores.lucro !== null && valores.lucro < 0 ? "Prejuízo" : "Lucro"}</dt>
          <dd className="text-right tabular-nums">
            {valores.lucro === null ? (
              "Pendente"
            ) : (
              <>
                <ValorLucro centavos={valores.lucro} />{" "}
                <span className="font-normal text-muted-foreground">
                  ({formatarPercentual(valores.lucroPercentual)})
                </span>
              </>
            )}
          </dd>
        </div>
      )}
    </dl>
  );
}

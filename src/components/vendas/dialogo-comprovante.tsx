"use client";

import { Download, Printer, Share2 } from "lucide-react";
import { toast } from "sonner";

import { Carregando, EstadoErro } from "@/components/comum/pagina";
import { Logotipo } from "@/components/layout/logotipo";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useConsulta } from "@/hooks/use-consulta";
import { baixarArquivo } from "@/lib/baixar-arquivo";
import { calcularVenda } from "@/lib/calculos/venda";
import { obterEmpresa } from "@/lib/dados";
import { formatarCnpj, formatarData, formatarMoeda, rotuloPagamento } from "@/lib/formatos";
import type { Venda } from "@/types";

export function DialogoComprovante({ venda, aoFechar }: { venda?: Venda; aoFechar: () => void }) {
  return (
    <Dialog open={Boolean(venda)} onOpenChange={(a) => !a && aoFechar()}>
      <DialogContent className="sm:max-w-md" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>Comprovante de venda</DialogTitle>
        </DialogHeader>
        {venda && <Comprovante venda={venda} />}
      </DialogContent>
    </Dialog>
  );
}

function Comprovante({ venda }: { venda: Venda }) {
  // O arquivo fica pronto antes do clique: compartilhar e abrir abas exigem ação direta do usuário.
  const { dados, erro, tentarNovamente } = useConsulta(async () => {
    const [empresa, { gerarComprovante }] = await Promise.all([
      obterEmpresa(),
      import("@/lib/pdf/comprovante"),
    ]);
    return { empresa, arquivo: await gerarComprovante(venda, empresa) };
  });
  if (erro) return <EstadoErro tentarNovamente={tentarNovamente} />;
  if (!dados) return <Carregando />;

  const { empresa, arquivo } = dados;
  const { subtotal, desconto, total } = calcularVenda(venda);
  const podeCompartilhar = navigator.canShare?.({ files: [arquivo] }) ?? false;

  async function compartilhar() {
    try {
      await navigator.share({ files: [arquivo], title: `Comprovante da venda nº ${venda.numero}` });
    } catch (e) {
      // AbortError: o usuário fechou a janela de compartilhamento.
      if ((e as Error).name !== "AbortError") {
        toast.error("Não foi possível compartilhar. Baixe o PDF e envie o arquivo.");
      }
    }
  }

  function imprimir() {
    const url = URL.createObjectURL(arquivo);
    if (!window.open(url, "_blank"))
      toast.error("O navegador bloqueou a nova aba. Baixe o PDF para imprimir.");
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }

  return (
    <>
      <div className="space-y-3 rounded-lg border p-4">
        <div className="flex items-center gap-3 border-b pb-3">
          {empresa.logotipo && <Logotipo src={empresa.logotipo} className="size-11" />}
          <div className="min-w-0">
            <p className="font-semibold break-words">{empresa.nome}</p>
            <p className="text-xs text-muted-foreground">CNPJ {formatarCnpj(empresa.cnpj)}</p>
          </div>
        </div>
        <div className="text-xs text-muted-foreground">
          <p>
            Venda nº {venda.numero} · {formatarData(venda.data)} · {rotuloPagamento(venda.formaPagamento)}
          </p>
          {venda.cliente && <p className="break-words">Cliente: {venda.cliente}</p>}
        </div>
        <ul className="space-y-2">
          {venda.itens.map((i) => (
            <li key={i.id} className="flex justify-between gap-3">
              <span className="min-w-0 break-words">
                {i.quantidade} × {i.nome}
              </span>
              <span className="whitespace-nowrap tabular-nums">
                {formatarMoeda(i.precoVendaCentavos * i.quantidade)}
              </span>
            </li>
          ))}
        </ul>
        <dl className="space-y-1 border-t pt-3">
          {desconto > 0 && (
            <>
              <div className="flex justify-between text-muted-foreground">
                <dt>Subtotal</dt>
                <dd>{formatarMoeda(subtotal)}</dd>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <dt>Desconto</dt>
                <dd>− {formatarMoeda(desconto)}</dd>
              </div>
            </>
          )}
          <div className="flex justify-between text-base font-semibold">
            <dt>Total</dt>
            <dd>{formatarMoeda(total)}</dd>
          </div>
        </dl>
      </div>
      <p className="text-xs text-muted-foreground">Este comprovante não substitui a nota fiscal.</p>
      <div className="grid grid-cols-2 gap-2">
        {podeCompartilhar && (
          <Button className="col-span-2" onClick={compartilhar}>
            <Share2 /> Compartilhar
          </Button>
        )}
        <Button variant={podeCompartilhar ? "outline" : "default"} onClick={() => baixarArquivo(arquivo)}>
          <Download /> Baixar PDF
        </Button>
        <Button variant="outline" onClick={imprimir}>
          <Printer /> Imprimir
        </Button>
      </div>
    </>
  );
}

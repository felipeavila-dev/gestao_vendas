import { CircleAlert, Info, type LucideIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export function CabecalhoPagina({
  titulo,
  descricao,
  children,
}: {
  titulo: string;
  descricao?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 md:mb-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{titulo}</h1>
        {descricao && <p className="mt-1 text-sm text-muted-foreground">{descricao}</p>}
      </div>
      {children}
    </div>
  );
}

export function Carregando() {
  return (
    <div className="space-y-3" role="status" aria-label="Carregando">
      <Skeleton className="h-24 w-full rounded-xl" />
      <Skeleton className="h-24 w-full rounded-xl" />
      <Skeleton className="h-24 w-full rounded-xl" />
    </div>
  );
}

export function Aviso({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex gap-2 rounded-lg border bg-card p-3 text-sm">
      <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

/** Explica por que o lucro mostrado está incompleto. */
export function AvisoCustoPendente({ quantidade }: { quantidade: number }) {
  if (!quantidade) return null;
  return (
    <Aviso>
      {quantidade === 1 ? "1 venda está" : `${quantidade} vendas estão`} com custo pendente e não{" "}
      {quantidade === 1 ? "entra" : "entram"} no lucro. Abra a venda e informe o preço de compra.
    </Aviso>
  );
}

export function EstadoErro({ tentarNovamente }: { tentarNovamente: () => void }) {
  return (
    <EstadoVazio
      icone={CircleAlert}
      titulo="Não foi possível carregar os dados"
      descricao="Verifique sua conexão e tente de novo."
    >
      <Button variant="outline" onClick={tentarNovamente}>
        Tentar novamente
      </Button>
    </EstadoVazio>
  );
}

export function EstadoVazio({
  icone: Icone,
  titulo,
  descricao,
  children,
}: {
  icone: LucideIcon;
  titulo: string;
  descricao?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed px-6 py-10 text-center">
      <Icone className="size-7 text-muted-foreground" aria-hidden />
      <p className="mt-3 font-medium">{titulo}</p>
      {descricao && <p className="mt-1 max-w-sm text-sm text-muted-foreground">{descricao}</p>}
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}

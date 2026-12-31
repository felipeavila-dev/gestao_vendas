import { TrendingDown, TrendingUp } from "lucide-react";

import { Card } from "@/components/ui/card";
import { formatarMoeda } from "@/lib/formatos";
import { cn } from "@/lib/utils";

/** Lucro ou prejuízo com ícone, sinal e cor. */
export function ValorLucro({ centavos, className }: { centavos: number; className?: string }) {
  const Icone = centavos < 0 ? TrendingDown : TrendingUp;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap",
        centavos < 0 ? "text-destructive" : centavos > 0 && "text-success",
        className,
      )}
    >
      {centavos !== 0 && <Icone className="size-[1em] shrink-0" aria-hidden />}
      {centavos > 0 && "+"}
      {formatarMoeda(centavos)}
    </span>
  );
}

export function Indicador({
  rotulo,
  detalhe,
  children,
}: {
  rotulo: string;
  detalhe?: string;
  children: React.ReactNode;
}) {
  return (
    <Card className="gap-1 px-4">
      <p className="text-sm text-muted-foreground">{rotulo}</p>
      <p className="text-2xl font-semibold tracking-tight">{children}</p>
      {detalhe && <p className="text-xs text-muted-foreground">{detalhe}</p>}
    </Card>
  );
}

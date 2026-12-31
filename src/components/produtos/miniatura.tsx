import { Package } from "lucide-react";
import Image from "next/image";

export function Miniatura({ foto }: { foto?: string }) {
  return (
    <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted text-muted-foreground">
      {foto ? (
        <Image src={foto} alt="" width={80} height={80} unoptimized className="size-full object-cover" />
      ) : (
        <Package className="size-5" aria-hidden />
      )}
    </span>
  );
}

import { Store } from "lucide-react";
import Image from "next/image";

import { cn } from "@/lib/utils";

export function Logotipo({ src, className }: { src?: string; className?: string }) {
  return (
    <span
      className={cn(
        "flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-lg",
        src ? "border bg-white" : "bg-primary text-primary-foreground",
        className,
      )}
    >
      {src ? (
        <Image src={src} alt="" width={160} height={160} unoptimized className="size-full object-contain" />
      ) : (
        <Store className="size-1/2" aria-hidden />
      )}
    </span>
  );
}

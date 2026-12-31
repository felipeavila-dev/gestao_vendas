"use client";

import { ImagePlus, Search, X } from "lucide-react";
import Image from "next/image";
import { useId, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatarDecimal } from "@/lib/formatos";
import { cn } from "@/lib/utils";
import type { Categoria } from "@/types";

export interface AtributosCampo {
  id: string;
  "aria-invalid": boolean;
  "aria-describedby"?: string;
}

export function Campo({
  rotulo,
  erro,
  opcional,
  ajuda,
  className,
  children,
}: {
  rotulo: string;
  erro?: string;
  opcional?: boolean;
  ajuda?: string;
  className?: string;
  children: (atributos: AtributosCampo) => React.ReactNode;
}) {
  const id = useId();
  const mensagem = erro ?? ajuda;
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={id}>
        {rotulo}
        {opcional && <span className="font-normal text-muted-foreground">(opcional)</span>}
      </Label>
      {children({
        id,
        "aria-invalid": Boolean(erro),
        "aria-describedby": mensagem ? `${id}-msg` : undefined,
      })}
      {mensagem && (
        <p id={`${id}-msg`} className={cn("text-xs", erro ? "text-destructive" : "text-muted-foreground")}>
          {mensagem}
        </p>
      )}
    </div>
  );
}

type PropsNumero = Omit<React.ComponentProps<typeof Input>, "value" | "onChange" | "type"> & {
  value: number | null | undefined;
  /** Campo vazio é null: com undefined, o React Hook Form volta ao valor padrão. */
  onChange: (valor: number | null) => void;
};

function lerDigitos(texto: string) {
  const digitos = texto.replace(/\D/g, "").slice(0, 11);
  return digitos ? Number(digitos) : null;
}

/** Os dígitos entram pela direita, como nas maquininhas: 1, 12, 123 vira 0,01, 0,12, 1,23. */
export function InputDecimal({
  value,
  onChange,
  prefixo,
  sufixo,
  className,
  ...props
}: PropsNumero & { prefixo?: string; sufixo?: string }) {
  const texto = value == null ? "" : formatarDecimal(value);
  return (
    <div className="relative">
      {prefixo && (
        <span className="pointer-events-none absolute inset-y-0 left-2.5 flex items-center text-sm text-muted-foreground">
          {prefixo}
        </span>
      )}
      <Input
        {...props}
        inputMode="numeric"
        autoComplete="off"
        placeholder="0,00"
        className={cn("tabular-nums", prefixo && "pl-9", sufixo && "pr-8", className)}
        value={texto}
        onChange={(e) => {
          // Apagar a partir de "0,00" esvazia o campo.
          const esvaziou = value === 0 && e.target.value.length < texto.length;
          onChange(esvaziou ? null : lerDigitos(e.target.value));
        }}
      />
      {sufixo && (
        <span className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-sm text-muted-foreground">
          {sufixo}
        </span>
      )}
    </div>
  );
}
export const InputMoeda = (props: PropsNumero) => <InputDecimal prefixo="R$" {...props} />;

export function InputInteiro({ value, onChange, ...props }: PropsNumero) {
  return (
    <Input
      {...props}
      inputMode="numeric"
      autoComplete="off"
      value={value ?? ""}
      onChange={(e) => onChange(lerDigitos(e.target.value.slice(0, 6)))}
    />
  );
}

export function CampoBusca({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (valor: string) => void;
  placeholder: string;
}) {
  return (
    <div className="relative w-full md:max-w-sm">
      <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <Input
        type="search"
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="bg-card pl-9"
      />
    </div>
  );
}

const SEM_CATEGORIA = "nenhuma";
export function SelectCategoria({
  categorias,
  value,
  onChange,
  vazio = "Sem categoria",
  ...props
}: {
  categorias: Categoria[];
  value?: string;
  onChange: (id?: string) => void;
  vazio?: string;
} & Partial<AtributosCampo>) {
  return (
    <Select
      value={value ?? SEM_CATEGORIA}
      onValueChange={(v) => onChange(v === SEM_CATEGORIA ? undefined : v)}
    >
      <SelectTrigger className="w-full" {...props}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={SEM_CATEGORIA}>{vazio}</SelectItem>
        {categorias.map((c) => (
          <SelectItem key={c.id} value={c.id}>
            {c.nome}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** Reduz a imagem antes de guardar. */
async function reduzirImagem(arquivo: File, maximo = 400) {
  const imagem = await createImageBitmap(arquivo);
  const escala = Math.min(1, maximo / Math.max(imagem.width, imagem.height));
  const tela = document.createElement("canvas");
  tela.width = Math.max(1, Math.round(imagem.width * escala));
  tela.height = Math.max(1, Math.round(imagem.height * escala));
  tela.getContext("2d")!.drawImage(imagem, 0, 0, tela.width, tela.height);
  imagem.close();
  return tela.toDataURL("image/webp", 0.85);
}

export function CampoImagem({
  rotulo,
  value,
  onChange,
  disabled,
}: {
  rotulo: string;
  value?: string;
  onChange: (imagem?: string) => void;
  disabled?: boolean;
}) {
  const entrada = useRef<HTMLInputElement>(null);
  const [lendo, setLendo] = useState(false);

  async function escolher(arquivo?: File) {
    if (!arquivo) return;
    setLendo(true);
    try {
      onChange(await reduzirImagem(arquivo));
    } catch {
      toast.error("Não foi possível ler a imagem. Use um arquivo PNG, JPG ou WebP.");
    } finally {
      setLendo(false);
      if (entrada.current) entrada.current.value = "";
    }
  }

  return (
    <div className="flex items-center gap-3">
      <div className="flex size-18 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted">
        {value ? (
          <Image src={value} alt={rotulo} width={144} height={144} unoptimized className="size-full bg-white object-contain" />
        ) : (
          <ImagePlus className="size-6 text-muted-foreground" aria-hidden />
        )}
      </div>
      <input
        ref={entrada}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        aria-label={rotulo}
        onChange={(e) => escolher(e.target.files?.[0])}
      />
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" disabled={disabled || lendo} onClick={() => entrada.current?.click()}>
          {value ? "Trocar imagem" : "Escolher imagem"}
        </Button>
        {value && (
          <Button type="button" variant="ghost" disabled={disabled || lendo} onClick={() => onChange(undefined)}>
            <X /> Remover
          </Button>
        )}
      </div>
    </div>
  );
}

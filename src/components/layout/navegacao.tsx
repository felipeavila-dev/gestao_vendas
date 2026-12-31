"use client";

import {
  ChartNoAxesColumn,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Plus,
  Receipt,
  ShoppingCart,
  Tags,
  UserRound,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useConsulta } from "@/hooks/use-consulta";
import { obterEmpresa, sair } from "@/lib/dados";
import { cn } from "@/lib/utils";
import { BotaoTema } from "./botao-tema";
import { Logotipo } from "./logotipo";
import { useSessao } from "./sessao";

interface Destino {
  href: string;
  rotulo: string;
  icone: LucideIcon;
}
const inicio: Destino = { href: "/dashboard", rotulo: "Início", icone: LayoutDashboard };
const vendas: Destino = { href: "/vendas", rotulo: "Vendas", icone: ShoppingCart };
const produtos: Destino = { href: "/produtos", rotulo: "Produtos", icone: Package };
const relatorios: Destino = { href: "/relatorios", rotulo: "Relatórios", icone: ChartNoAxesColumn };
const perfil: Destino = { href: "/perfil", rotulo: "Perfil", icone: UserRound };
const demais: Destino[] = [
  { href: "/categorias", rotulo: "Categorias", icone: Tags },
  { href: "/despesas", rotulo: "Despesas", icone: Receipt },
  relatorios,
  { href: "/equipe", rotulo: "Equipe", icone: UsersRound },
  perfil,
];
const menuFuncionario = [vendas, relatorios, perfil];

const estaAtivo = (caminho: string, href: string) => caminho === href || caminho.startsWith(`${href}/`);

function LinkMenu({ destino, aoNavegar }: { destino: Destino; aoNavegar?: () => void }) {
  const ativo = estaAtivo(usePathname(), destino.href);
  const Icone = destino.icone;
  return (
    <Link
      href={destino.href}
      onClick={aoNavegar}
      aria-current={ativo ? "page" : undefined}
      className={cn(
        "flex h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors md:h-10",
        ativo ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      <Icone className="size-4.5" aria-hidden />
      {destino.rotulo}
    </Link>
  );
}

function useSair() {
  const router = useRouter();
  return async () => {
    await sair();
    router.replace("/login");
  };
}

function BotaoSair() {
  const encerrar = useSair();
  return (
    <button
      type="button"
      onClick={encerrar}
      className="flex h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground md:h-10"
    >
      <LogOut className="size-4.5" aria-hidden />
      Sair
    </button>
  );
}

function MarcaEmpresa() {
  const { dados } = useConsulta(obterEmpresa);
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <Logotipo src={dados?.logotipo} />
      <span className="truncate font-semibold">{dados?.nome ?? " "}</span>
    </div>
  );
}

export function MenuLateral() {
  const { administrador } = useSessao();
  const destinos = administrador ? [inicio, vendas, produtos, ...demais] : menuFuncionario;
  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r bg-card p-4 md:flex">
      <MarcaEmpresa />
      <Button asChild className="mt-6">
        <Link href="/vendas/nova">
          <Plus /> Nova venda
        </Link>
      </Button>
      <nav aria-label="Principal" className="mt-4 flex flex-1 flex-col gap-1 overflow-y-auto">
        {destinos.map((d) => (
          <LinkMenu key={d.href} destino={d} />
        ))}
      </nav>
      <div className="flex items-center justify-between border-t pt-3">
        <BotaoSair />
        <BotaoTema />
      </div>
    </aside>
  );
}

export function TopoCelular() {
  return (
    <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b bg-card px-4 py-2 md:hidden">
      <MarcaEmpresa />
      <BotaoTema />
    </header>
  );
}

function ItemBarra({ destino }: { destino: Destino }) {
  const ativo = estaAtivo(usePathname(), destino.href);
  const Icone = destino.icone;
  return (
    <Link
      href={destino.href}
      aria-current={ativo ? "page" : undefined}
      className={cn(classeBarra, ativo ? "text-primary" : "text-muted-foreground")}
    >
      <Icone className="size-5" aria-hidden />
      {destino.rotulo}
    </Link>
  );
}
const classeBarra = "flex h-15 flex-col items-center justify-center gap-1 text-[0.7rem] font-medium";

export function BarraCelular() {
  const [aberto, setAberto] = useState(false);
  const caminho = usePathname();
  const encerrar = useSair();
  const { administrador } = useSessao();
  const noMenu = demais.some((d) => estaAtivo(caminho, d.href));
  return (
    <nav
      aria-label="Principal"
      className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t bg-card pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ItemBarra destino={administrador ? inicio : vendas} />
      <ItemBarra destino={administrador ? vendas : relatorios} />
      <Link href="/vendas/nova" aria-label="Nova venda" className="flex items-center justify-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <Plus className="size-6" aria-hidden />
        </span>
      </Link>
      <ItemBarra destino={administrador ? produtos : perfil} />
      {administrador ? (
        <Sheet open={aberto} onOpenChange={setAberto}>
          <SheetTrigger className={cn(classeBarra, noMenu ? "text-primary" : "text-muted-foreground")}>
            <Menu className="size-5" aria-hidden />
            Mais
          </SheetTrigger>
          <SheetContent side="bottom" className="rounded-t-2xl" aria-describedby={undefined}>
            <SheetHeader>
              <SheetTitle>Mais opções</SheetTitle>
            </SheetHeader>
            <div className="flex flex-col gap-1 px-4 pb-6">
              {demais.map((d) => (
                <LinkMenu key={d.href} destino={d} aoNavegar={() => setAberto(false)} />
              ))}
              <BotaoSair />
            </div>
          </SheetContent>
        </Sheet>
      ) : (
        <button type="button" onClick={encerrar} className={cn(classeBarra, "text-muted-foreground")}>
          <LogOut className="size-5" aria-hidden />
          Sair
        </button>
      )}
    </nav>
  );
}

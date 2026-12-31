import { BotaoTema } from "@/components/layout/botao-tema";
import { Logotipo } from "@/components/layout/logotipo";

export default function LayoutAcesso({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <div className="flex justify-end p-3">
        <BotaoTema />
      </div>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 pb-16">
        <div className="mb-6 flex items-center justify-center gap-2.5">
          <Logotipo />
          <span className="text-lg font-semibold">Gestão de Vendas</span>
        </div>
        {children}
      </main>
    </div>
  );
}

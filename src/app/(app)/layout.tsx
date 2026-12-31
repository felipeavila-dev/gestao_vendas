import { BarraCelular, MenuLateral, TopoCelular } from "@/components/layout/navegacao";

export default function LayoutApp({ children }: { children: React.ReactNode }) {
  return (
    <div className="md:flex">
      <MenuLateral />
      <div className="min-w-0 flex-1">
        <TopoCelular />
        <main className="mx-auto w-full max-w-6xl px-4 pt-5 pb-28 md:px-8 md:py-8">{children}</main>
      </div>
      <BarraCelular />
    </div>
  );
}

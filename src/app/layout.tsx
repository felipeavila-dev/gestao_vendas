import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";

import { LinkDoEmail } from "@/components/auth/link-do-email";
import { AreaVisivel } from "@/components/layout/area-visivel";
import { ProvedorTema } from "@/components/layout/provedor-tema";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Gestão de Vendas", template: "%s · Gestão de Vendas" },
  description: "Vendas, estoque e despesas da sua empresa em um só lugar.",
};
export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f8fa" },
    { media: "(prefers-color-scheme: dark)", color: "#0e0f11" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${geistSans.variable} antialiased`} suppressHydrationWarning>
      {/* Extensões do navegador acrescentam atributos ao body antes de o React carregar. */}
      <body className="min-h-dvh" suppressHydrationWarning>
        <ProvedorTema>
          {children}
          <LinkDoEmail />
          <AreaVisivel />
          <Toaster position="top-center" />
        </ProvedorTema>
      </body>
    </html>
  );
}

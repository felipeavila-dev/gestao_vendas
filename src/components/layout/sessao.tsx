"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, use, useEffect } from "react";

import { Carregando, EstadoErro } from "@/components/comum/pagina";
import { useConsulta } from "@/hooks/use-consulta";
import { obterUsuarioAtual, sair } from "@/lib/dados";
import type { PerfilUsuario, Usuario } from "@/types";

const ContextoSessao = createContext<Usuario | null>(null);

/** Pessoa que está usando o sistema. */
export function useSessao() {
  const usuario = use(ContextoSessao);
  if (!usuario) throw new Error("useSessao só funciona dentro de ProvedorSessao");
  return { usuario, administrador: usuario.perfil === "administrador" };
}

const ROTAS_FUNCIONARIO = ["/vendas", "/relatorios", "/perfil"];
export const paginaInicial = (perfil: PerfilUsuario) =>
  perfil === "administrador" ? "/dashboard" : "/vendas";
const podeAcessar = (perfil: PerfilUsuario, caminho: string) =>
  perfil === "administrador" ||
  ROTAS_FUNCIONARIO.some((r) => caminho === r || caminho.startsWith(`${r}/`));

/** Só melhora a navegação: quem protege os dados é o banco. */
export function ProvedorSessao({ children }: { children: React.ReactNode }) {
  const { dados: usuario, erro, tentarNovamente } = useConsulta(obterUsuarioAtual);
  const caminho = usePathname();
  const router = useRouter();
  const destino = usuario?.senha_provisoria
    ? "/primeiro-acesso"
    : usuario && !podeAcessar(usuario.perfil, caminho)
      ? paginaInicial(usuario.perfil)
      : undefined;

  useEffect(() => {
    if (destino) router.replace(destino);
  }, [destino, router]);

  // null: sem sessão ou acesso desativado.
  useEffect(() => {
    if (usuario === null) sair().then(() => router.replace("/login"));
  }, [usuario, router]);

  if (erro || !usuario || destino) {
    return (
      <div className="mx-auto max-w-6xl p-4 md:p-8">
        {erro ? <EstadoErro tentarNovamente={tentarNovamente} /> : <Carregando />}
      </div>
    );
  }
  return <ContextoSessao value={usuario}>{children}</ContextoSessao>;
}

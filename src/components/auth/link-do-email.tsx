"use client";

import { useEffect } from "react";
import { toast } from "sonner";

import { supabase } from "@/lib/supabase/navegador";

/** Conclui o acesso vindo dos links de confirmação, convite e recuperação de senha. */
export function LinkDoEmail() {
  useEffect(() => {
    const dados = new URLSearchParams(window.location.hash.slice(1));
    const acesso = dados.get("access_token");
    const renovacao = dados.get("refresh_token");
    if (!acesso && !dados.get("error")) return;
    // Remove os tokens da barra de endereço e do histórico.
    window.history.replaceState(null, "", window.location.pathname);

    if (!acesso || !renovacao) {
      toast.error("Este link expirou ou já foi usado. Peça um novo.");
      return;
    }
    const criarSenha = ["invite", "recovery"].includes(dados.get("type") ?? "");
    supabase()
      .auth.setSession({ access_token: acesso, refresh_token: renovacao })
      .then(({ error }) => {
        if (error) toast.error("Este link expirou ou já foi usado. Peça um novo.");
        else window.location.replace(criarSenha ? "/redefinir-senha" : "/dashboard");
      });
  }, []);
  return null;
}

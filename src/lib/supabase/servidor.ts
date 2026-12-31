import "server-only";

import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

import { SUPABASE_CHAVE_PUBLICA, SUPABASE_URL } from "./env";

const SEM_SESSAO = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false };

/** Age em nome de quem fez a requisição. */
export async function supabaseDoUsuario() {
  const armazenados = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_CHAVE_PUBLICA, {
    cookies: {
      getAll: () => armazenados.getAll(),
      setAll: (lista) => lista.forEach((c) => armazenados.set(c.name, c.value, c.options)),
    },
  });
}

export const supabaseAnonimo = () =>
  createClient(SUPABASE_URL, SUPABASE_CHAVE_PUBLICA, { auth: { ...SEM_SESSAO, flowType: "implicit" } });

/** Chave secreta: ignora o RLS. Use só depois de conferir quem está pedindo. */
export function supabaseAdmin() {
  const chave = process.env.SUPABASE_SECRET_KEY;
  if (!chave) throw new Error("Falta SUPABASE_SECRET_KEY no ambiente do servidor.");
  return createClient(SUPABASE_URL, chave, { auth: SEM_SESSAO });
}

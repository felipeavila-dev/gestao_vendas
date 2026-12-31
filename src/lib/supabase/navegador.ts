import { createBrowserClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";

import { SUPABASE_CHAVE_PUBLICA, SUPABASE_URL } from "./env";

/** Cliente da sessão do usuário; o RLS do banco limita o que ele acessa. */
export const supabase = () =>
  createBrowserClient(SUPABASE_URL, SUPABASE_CHAVE_PUBLICA, {
    // Os links de e-mail são tratados pelo componente LinkDoEmail.
    auth: { detectSessionInUrl: false },
  });

/** Cliente sem sessão cujos links de e-mail funcionam mesmo abertos em outro aparelho. */
export const supabaseSemSessao = () =>
  createClient(SUPABASE_URL, SUPABASE_CHAVE_PUBLICA, {
    auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

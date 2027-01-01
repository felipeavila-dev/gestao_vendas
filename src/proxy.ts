import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { SUPABASE_CHAVE_PUBLICA, SUPABASE_URL } from "@/lib/supabase/env";

const PUBLICAS = ["/login", "/cadastro", "/recuperar-senha", "/redefinir-senha"];

/** Renova a sessão e manda para o login quem não está autenticado. */
export async function proxy(request: NextRequest) {
  let resposta = NextResponse.next({ request });
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_CHAVE_PUBLICA, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (lista, cabecalhos) => {
        lista.forEach((c) => request.cookies.set(c.name, c.value));
        resposta = NextResponse.next({ request });
        lista.forEach((c) => resposta.cookies.set(c.name, c.value, c.options));
        Object.entries(cabecalhos ?? {}).forEach(([nome, valor]) => resposta.headers.set(nome, valor));
      },
    },
  });
  const { data } = await supabase.auth.getClaims();
  if (!data && !PUBLICAS.includes(request.nextUrl.pathname)) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return resposta;
}

export const config = {
  matcher: ["/((?!api/manter-ativo|_next/static|_next/image|favicon.ico).*)"],
};

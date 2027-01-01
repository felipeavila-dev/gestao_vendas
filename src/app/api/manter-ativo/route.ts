import { connection } from "next/server";

import { supabaseAnonimo } from "@/lib/supabase/servidor";

/**
 * Chamada uma vez por dia pelo Vercel Cron (vercel.json) para o Supabase gratuito não
 * pausar o projeto por inatividade. É pública e não expõe nenhum dado.
 */
export async function GET() {
  // Roda a cada chamada, nunca no build.
  await connection();
  const { error } = await supabaseAnonimo().rpc("cnpj_disponivel", { p_cnpj: "" });
  if (error) console.error("Consulta diária ao banco falhou", error);
  return Response.json({ ok: !error }, { status: error ? 500 : 200 });
}

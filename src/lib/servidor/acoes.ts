"use server";

import { headers } from "next/headers";

import { traduzirErro } from "@/lib/dados/erros";
import { supabaseAdmin, supabaseAnonimo, supabaseDoUsuario } from "@/lib/supabase/servidor";
import { cadastroSchema, pessoaSchema, type CadastroForm, type PessoaForm } from "@/lib/validacoes";
import { limparCnpj } from "@/lib/validacoes/cnpj";

// Ações devolvem { erro } porque o Next esconde a mensagem de exceções em produção.
const CNPJ_REPETIDO = "Este CNPJ já está cadastrado.";

/** Destino dos links de e-mail. O Supabase só aceita endereços liberados no painel. */
async function urlDeRetorno() {
  const h = await headers();
  return `${h.get("origin") ?? `http://${h.get("host")}`}/login`;
}

async function enviarLogotipo(usuarioId: string, imagem: string) {
  const partes = /^data:(image\/(webp|png|jpeg));base64,(.+)$/.exec(imagem);
  if (!partes) throw new Error("Imagem inválida");
  const admin = supabaseAdmin();
  const { data, error } = await admin.from("usuarios").select("empresa_id").eq("id", usuarioId).single();
  if (error) throw error;
  const caminho = `${data.empresa_id}/logo-${crypto.randomUUID()}.${partes[2]}`;
  const envio = await admin.storage
    .from("imagens")
    .upload(caminho, Buffer.from(partes[3], "base64"), { contentType: partes[1] });
  if (envio.error) throw envio.error;
  const gravacao = await admin
    .from("empresas")
    .update({ logotipo_caminho: caminho })
    .eq("id", data.empresa_id);
  if (gravacao.error) throw gravacao.error;
}

export async function cadastrarEmpresaAcao(
  formulario: CadastroForm,
): Promise<{ erro: string } | { confirmarEmail: boolean }> {
  const validacao = cadastroSchema.safeParse(formulario);
  if (!validacao.success) return { erro: validacao.error.issues[0].message };
  const d = validacao.data;
  const cnpj = limparCnpj(d.cnpj);
  const supabase = supabaseAnonimo();

  const disponivel = await supabase.rpc("cnpj_disponivel", { p_cnpj: cnpj });
  if (disponivel.error) return { erro: traduzirErro(disponivel.error).message };
  if (!disponivel.data) return { erro: CNPJ_REPETIDO };

  const { data, error } = await supabase.auth.signUp({
    email: d.email,
    password: d.senha,
    options: {
      emailRedirectTo: await urlDeRetorno(),
      data: { nome_empresa: d.nome, cnpj, responsavel: d.responsavel ?? "" },
    },
  });
  if (error) {
    // Dois cadastros simultâneos com o mesmo CNPJ: o banco recusa o segundo.
    const repetido = !(await supabase.rpc("cnpj_disponivel", { p_cnpj: cnpj })).data;
    return { erro: repetido ? CNPJ_REPETIDO : traduzirErro(error).message };
  }
  // Para um e-mail já cadastrado, o Supabase responde sem identidades; não revelamos isso.
  if (d.logotipo && data.user?.identities?.length) {
    // O logotipo é opcional e pode ser enviado depois pelo Perfil.
    await enviarLogotipo(data.user.id, d.logotipo).catch((e) => console.error("Logotipo não enviado", e));
  }
  return { confirmarEmail: !data.session };
}

export async function convidarPessoaAcao(formulario: PessoaForm): Promise<{ erro?: string }> {
  const validacao = pessoaSchema.safeParse(formulario);
  if (!validacao.success) return { erro: validacao.error.issues[0].message };
  const { nome, email, perfil } = validacao.data;

  const supabase = await supabaseDoUsuario();
  const { data: sessao } = await supabase.auth.getUser();
  const { data: quem } = await supabase
    .from("usuarios")
    .select("empresa_id, perfil, ativo")
    .eq("id", sessao.user?.id ?? "00000000-0000-0000-0000-000000000000")
    .maybeSingle();
  if (!quem?.ativo || quem.perfil !== "administrador") {
    return { erro: "Só administradores podem convidar pessoas." };
  }

  const admin = supabaseAdmin();
  const convite = await admin.auth.admin.inviteUserByEmail(email, { redirectTo: await urlDeRetorno() });
  if (convite.error) return { erro: traduzirErro(convite.error).message };
  const inclusao = await admin
    .from("usuarios")
    .insert({ id: convite.data.user.id, empresa_id: quem.empresa_id, nome, email, perfil });
  if (inclusao.error) {
    await admin.auth.admin.deleteUser(convite.data.user.id);
    return { erro: traduzirErro(inclusao.error).message };
  }
  return {};
}

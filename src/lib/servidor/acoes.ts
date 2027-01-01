"use server";

import { headers } from "next/headers";

import { traduzirErro } from "@/lib/dados/erros";
import { supabaseAdmin, supabaseAnonimo, supabaseDoUsuario } from "@/lib/supabase/servidor";
import {
  cadastroSchema,
  novaPessoaSchema,
  redefinirSenhaSchema,
  senhaFuncionarioSchema,
  type CadastroForm,
  type NovaPessoaForm,
  type RedefinirSenhaForm,
} from "@/lib/validacoes";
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

/** Empresa de quem fez a requisição, somente se for um administrador ativo. */
async function empresaDoAdministrador(): Promise<string | null> {
  const supabase = await supabaseDoUsuario();
  const { data: sessao } = await supabase.auth.getUser();
  const { data: quem } = await supabase
    .from("usuarios")
    .select("empresa_id, perfil, ativo")
    .eq("id", sessao.user?.id ?? "00000000-0000-0000-0000-000000000000")
    .maybeSingle();
  return quem?.ativo && quem.perfil === "administrador" ? quem.empresa_id : null;
}

export async function alterarSenhaFuncionarioAcao(
  id: string,
  formulario: RedefinirSenhaForm,
): Promise<{ erro?: string }> {
  const validacao = senhaFuncionarioSchema.safeParse(formulario);
  if (!validacao.success) return { erro: validacao.error.issues[0].message };
  const empresaId = await empresaDoAdministrador();
  if (!empresaId) return { erro: "Só administradores podem alterar senhas." };

  const admin = supabaseAdmin();
  // A chave secreta ignora o RLS: a empresa e o perfil precisam ser conferidos aqui.
  const alvo = await admin
    .from("usuarios")
    .select("id")
    .eq("id", id)
    .eq("empresa_id", empresaId)
    .eq("perfil", "funcionario")
    .maybeSingle();
  if (alvo.error) return { erro: traduzirErro(alvo.error).message };
  if (!alvo.data) return { erro: "Funcionário não encontrado." };

  return trocarSenha(id, validacao.data.senha);
}

/** Troca a senha com a autorização que o banco exige para funcionários. Confira antes quem pede. */
async function trocarSenha(id: string, senha: string): Promise<{ erro?: string }> {
  const admin = supabaseAdmin();
  const autorizacao = await admin
    .from("trocas_de_senha_autorizadas")
    .upsert({ usuario_id: id, expira_em: new Date(Date.now() + 60_000).toISOString() });
  if (autorizacao.error) return { erro: traduzirErro(autorizacao.error).message };
  const troca = await admin.auth.admin.updateUserById(id, { password: senha });
  // Se a troca falhou, a autorização não pode sobrar para outra tentativa.
  await admin.from("trocas_de_senha_autorizadas").delete().eq("usuario_id", id);
  return troca.error ? { erro: traduzirErro(troca.error).message } : {};
}

export async function trocarSenhaInicialAcao(formulario: RedefinirSenhaForm): Promise<{ erro?: string }> {
  const validacao = redefinirSenhaSchema.safeParse(formulario);
  if (!validacao.success) return { erro: validacao.error.issues[0].message };

  const supabase = await supabaseDoUsuario();
  const { data } = await supabase.auth.getClaims();
  // Só vale para quem entrou com a senha: um link de recuperação não serve.
  const comSenha = data?.claims.amr?.some((m) => (typeof m === "string" ? m : m.method) === "password");
  const { data: quem } = await supabase
    .from("usuarios")
    .select("senha_provisoria, ativo")
    .eq("id", data?.claims.sub ?? "00000000-0000-0000-0000-000000000000")
    .maybeSingle();
  if (!data || !comSenha || !quem?.ativo || !quem.senha_provisoria) {
    return { erro: "Não é possível trocar a senha. Peça ao administrador." };
  }
  return trocarSenha(data.claims.sub, validacao.data.senha);
}

export async function cadastrarPessoaAcao(formulario: NovaPessoaForm): Promise<{ erro?: string }> {
  const validacao = novaPessoaSchema.safeParse(formulario);
  if (!validacao.success) return { erro: validacao.error.issues[0].message };
  const { nome, email, perfil, senha } = validacao.data;

  const empresaId = await empresaDoAdministrador();
  if (!empresaId) return { erro: "Só administradores podem cadastrar pessoas." };

  const admin = supabaseAdmin();
  // email_confirm: a conta já nasce ativa, sem envio de e-mail.
  const conta = await admin.auth.admin.createUser({ email, password: senha, email_confirm: true });
  if (conta.error) return { erro: traduzirErro(conta.error).message };
  const inclusao = await admin
    .from("usuarios")
    .insert({
      id: conta.data.user.id,
      empresa_id: empresaId,
      nome,
      email,
      perfil,
      senha_provisoria: true,
    });
  if (inclusao.error) {
    await admin.auth.admin.deleteUser(conta.data.user.id);
    return { erro: traduzirErro(inclusao.error).message };
  }
  return {};
}

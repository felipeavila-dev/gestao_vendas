/** Erro com mensagem pronta para mostrar ao usuário. */
export class ErroDados extends Error {}

export const mensagemDeErro = (erro: unknown) =>
  erro instanceof ErroDados ? erro.message : "Algo deu errado. Tente novamente.";

const DO_ACESSO: Record<string, string> = {
  invalid_credentials: "E-mail ou senha incorretos.",
  email_not_confirmed: "Confirme seu e-mail pelo link que enviamos antes de entrar.",
  over_email_send_rate_limit: "Muitos e-mails enviados. Aguarde alguns minutos e tente de novo.",
  over_request_rate_limit: "Muitas tentativas. Aguarde alguns minutos.",
  email_address_not_authorized: "O envio de e-mails ainda não foi liberado para este endereço.",
  email_address_invalid: "Este e-mail não é aceito.",
  email_exists: "Este e-mail já tem uma conta.",
  user_already_exists: "Este e-mail já tem uma conta.",
  weak_password: "Escolha uma senha mais forte.",
  same_password: "A nova senha deve ser diferente da atual.",
};

/** Traduz erros do Supabase sem expor detalhes internos. */
export function traduzirErro(erro: { code?: string; message: string }): ErroDados {
  if (erro.code && DO_ACESSO[erro.code]) return new ErroDados(DO_ACESSO[erro.code]);
  // P0001: mensagens escritas por nós nas funções do banco.
  if (erro.code === "P0001") return new ErroDados(erro.message);
  if (erro.code === "42501") return new ErroDados("Você não tem permissão para fazer isso.");
  console.error(erro);
  return new ErroDados("Algo deu errado. Tente novamente.");
}

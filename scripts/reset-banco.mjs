// Apaga TODOS os dados do projeto Supabase: empresas, contas de login, registros e imagens.
// Uso: npm run reset-banco
import { createClient } from "@supabase/supabase-js";
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";

const FRASE = "APAGAR TUDO";

function parar(mensagem) {
  console.error(mensagem);
  process.exit(1);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const chave = process.env.SUPABASE_SECRET_KEY;
if (!url || !chave) parar("Faltam NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SECRET_KEY no .env.local.");

let projeto;
try {
  projeto = readFileSync("supabase/.temp/project-ref", "utf8").trim();
} catch {
  parar("Projeto não vinculado. Rode: npx supabase link");
}
// Os registros são apagados no projeto vinculado e as imagens no do .env.local: têm de ser o mesmo.
if (new URL(url).hostname.split(".")[0] !== projeto) {
  parar("O .env.local aponta para um projeto diferente do vinculado pela CLI. Nada foi apagado.");
}
if (!process.stdin.isTTY) parar("Rode em um terminal, para poder confirmar. Nada foi apagado.");

console.log(`\nProjeto: ${projeto} (${url})`);
console.log("Serão apagados TODOS os dados: empresas, contas de login, produtos, vendas, despesas e imagens.");
console.log("Não há como desfazer.\n");
const leitor = createInterface({ input: process.stdin, output: process.stdout });
const resposta = await leitor.question(`Para continuar, digite ${FRASE}: `);
leitor.close();
if (resposta.trim() !== FRASE) parar("Cancelado. Nada foi apagado.");

console.log("\nApagando os registros…");
try {
  execSync("npx supabase db query --remote --yes --file scripts/reset-banco.sql", { stdio: "inherit" });
} catch {
  parar("Não foi possível apagar os registros. Confira o login com: npx supabase login");
}

console.log("Apagando as imagens…");
const imagens = createClient(url, chave, { auth: { persistSession: false } }).storage.from("imagens");
async function listar(pasta) {
  const { data, error } = await imagens.list(pasta, { limit: 1000 });
  if (error) parar(`Os registros foram apagados, mas não as imagens: ${error.message}. Rode de novo.`);
  return data;
}
// As imagens ficam em {empresa_id}/arquivo.
for (const pasta of await listar("")) {
  for (;;) {
    const arquivos = await listar(pasta.name);
    if (!arquivos.length) break;
    const { data, error } = await imagens.remove(arquivos.map((a) => `${pasta.name}/${a.name}`));
    if (error || !data.length) parar("Os registros foram apagados, mas sobraram imagens. Rode de novo.");
  }
}
console.log("\nPronto. O banco está vazio; crie a empresa novamente em /cadastro.");

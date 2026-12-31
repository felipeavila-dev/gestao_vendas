// Fase 1: os dados de teste ficam no navegador. Na fase 2, este arquivo dá lugar ao Supabase.
import { criarBancoMock, type BancoMock } from "@/lib/mocks";

const CHAVE = "gestao-vendas:dados-de-teste:v2";
const EVENTO = "gestao-vendas:dados-alterados";
const espera = () => new Promise((resolve) => setTimeout(resolve, 200));

/** Erro com mensagem pronta para mostrar ao usuário. */
export class ErroDados extends Error {}

export const mensagemDeErro = (erro: unknown) =>
  erro instanceof ErroDados ? erro.message : "Algo deu errado. Tente novamente.";

function carregar(): BancoMock {
  const salvo = localStorage.getItem(CHAVE);
  if (salvo) return JSON.parse(salvo) as BancoMock;
  const novo = criarBancoMock();
  localStorage.setItem(CHAVE, JSON.stringify(novo));
  return novo;
}

export const usuarioAtual = (banco: BancoMock) =>
  banco.usuarios.find((u) => u.id === banco.usuarioAtualId)!;
export const ehAdministrador = (banco: BancoMock) => usuarioAtual(banco).perfil === "administrador";
/** Repete no teste o que as políticas do banco garantem na fase 2. */
export function exigirAdministrador(banco: BancoMock) {
  if (!ehAdministrador(banco)) throw new ErroDados("Só administradores podem fazer isso.");
}

export async function ler<T>(seleciona: (banco: BancoMock) => T): Promise<T> {
  await espera();
  return seleciona(carregar());
}

/** Se `altera` lançar um erro, nada é gravado. */
export async function gravar<T>(altera: (banco: BancoMock) => T): Promise<T> {
  await espera();
  const banco = carregar();
  const resultado = altera(banco);
  try {
    localStorage.setItem(CHAVE, JSON.stringify(banco));
  } catch {
    throw new ErroDados("O espaço de teste do navegador acabou. Use imagens menores.");
  }
  window.dispatchEvent(new Event(EVENTO));
  return resultado;
}

export async function restaurarDadosDeTeste() {
  localStorage.removeItem(CHAVE);
  window.dispatchEvent(new Event(EVENTO));
}

export function assinarAlteracoes(aoAlterar: () => void) {
  window.addEventListener(EVENTO, aoAlterar);
  return () => window.removeEventListener(EVENTO, aoAlterar);
}

export const novoId = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

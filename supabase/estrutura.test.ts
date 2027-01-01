// Aplica as migrations em um PostgreSQL em memória, com o mínimo do Supabase simulado.
import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";
import { beforeAll, beforeEach, afterEach, expect, it } from "vitest";

const db = new PGlite();
const A = "00000000-0000-0000-0000-00000000000a";
const B = "00000000-0000-0000-0000-00000000000b";
const F = "00000000-0000-0000-0000-00000000000f"; // funcionário da empresa A

const BASE = `
  create role anon; create role authenticated; create role service_role bypassrls;
  create schema auth; create schema storage;
  grant usage on schema auth, storage to anon, authenticated, service_role;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb, encrypted_password text);
  create function auth.uid() returns uuid language sql stable
    as $$ select nullif(current_setting('app.uid', true), '')::uuid $$;
  create table storage.buckets (id text primary key, name text, public boolean,
    file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
  grant all on storage.objects to anon, authenticated;
  create function storage.foldername(name text) returns text[] language sql
    as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
  -- O Supabase concede tudo por padrão; a migration precisa restringir.
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant execute on functions to anon, authenticated;
`;

const entrar = (id: string) => db.exec(`reset role; set app.uid = '${id}'; set role authenticated`);
const um = async <T = Record<string, unknown>>(sql: string, p: unknown[] = []) =>
  (await db.query<T>(sql, p)).rows[0];
/** Uma falha aborta a transação; o savepoint permite continuar o teste. */
async function falha(sql: string, p: unknown[] = [], mensagem?: string | RegExp) {
  await db.exec("savepoint s");
  await expect(db.query(sql, p)).rejects.toThrow(mensagem);
  await db.exec("rollback to s");
}
const novoProduto = async (quantidade: number, nome = "Produto", categoria: string | null = null) =>
  (await um<{ id: string }>(
    `insert into produtos (nome, descricao, preco_compra_centavos, preco_venda_centavos, quantidade, categoria_id)
     values ($1, 'Do cadastro', 1000, 2000, $2, $3) returning id`, [nome, quantidade, categoria],
  )).id;
const estoque = async (id: string) =>
  (await um<{ quantidade: number }>("select quantidade from produtos where id = $1", [id])).quantidade;
const item = (produto_id: string | null, quantidade = 1, extra = {}) => ({
  origem: produto_id ? "catalogo" : "manual", produto_id, nome: "Digitado", descricao: "Manual",
  preco_compra_centavos: 1000, preco_venda_centavos: 2000, quantidade, ...extra,
});
const venda = (itens: unknown[], extra = {}) => ({
  itens, forma_pagamento: "pix", desconto_centavos: 0, taxa_repassada: false, taxa_centesimos: 0,
  data: "2026-12-31", ...extra,
});
const REGISTRAR = "select registrar_venda($1) as id";
const registrar = async (v: unknown) => (await um<{ id: string }>(REGISTRAR, [v])).id;

beforeAll(async () => {
  await db.exec(BASE);
  const pasta = new URL("./migrations/", import.meta.url);
  for (const f of readdirSync(pasta).sort()) await db.exec(readFileSync(new URL(f, pasta), "utf8"));
  for (const [id, nome, cnpj] of [[A, "Empresa A", "11222333000181"], [B, "Empresa B", "12ABC34501DE35"]]) {
    await db.query("insert into auth.users values ($1, $2, $3)", [
      id, `${id}@teste.com`, { nome_empresa: nome, cnpj, responsavel: "" },
    ]);
  }
  await db.query("insert into auth.users values ($1, 'f@teste.com', '{}')", [F]);
  await db.exec(`set role service_role;
    insert into usuarios (id, empresa_id, nome, email, perfil)
      select '${F}', empresa_id, 'Funcionário', 'f@teste.com', 'funcionario' from usuarios where id = '${A}';
    reset role`);
}, 60_000);
beforeEach(async () => { await db.exec("begin"); await entrar(A); });
afterEach(async () => { await db.exec("rollback; reset role"); });

it("o cadastro cria a empresa e recusa CNPJ malformado", async () => {
  expect((await db.query("select nome, responsavel from empresas")).rows).toEqual([
    { nome: "Empresa A", responsavel: null },
  ]);
  await db.exec("reset role");
  await falha("insert into auth.users values (gen_random_uuid(), 'x@x.com', $1)", [{ nome_empresa: "X", cnpj: "123" }]);
});

it("uma empresa não vê nem altera dados de outra", async () => {
  const p = await novoProduto(5);
  const c = (await um<{ id: string }>("insert into categorias (nome, descricao) values ('C', 'D') returning id")).id;
  const v = await registrar(venda([item(p)]));
  const empresaA = (await um<{ id: string }>("select id from empresas")).id;
  await db.query("insert into storage.objects (bucket_id, name) values ('imagens', $1)", [`${empresaA}/logo.webp`]);

  await entrar(B);
  for (const t of ["categorias", "produtos", "vendas", "itens_venda", "storage.objects"]) {
    expect((await db.query(`select id from ${t}`)).rows, t).toEqual([]);
  }
  expect((await db.query("update produtos set quantidade = 0")).affectedRows).toBe(0);
  expect((await db.query("delete from categorias")).affectedRows).toBe(0);
  await falha("insert into despesas (empresa_id, nome, descricao, valor_centavos, data) values ($1, 'x', 'x', 1, now())", [empresaA], /row-level security/);
  await falha("insert into storage.objects (bucket_id, name) values ('imagens', $1)", [`${empresaA}/x.webp`], /row-level security/);
  await falha("insert into produtos (nome, preco_compra_centavos, preco_venda_centavos, quantidade, categoria_id) values ('x', 1, 1, 1, $1)", [c], /foreign key/);
  await falha(REGISTRAR, [venda([item(p)])], "não existe mais");
  await falha("select cancelar_venda($1)", [v], "não encontrada");
});

it("visitantes sem login não acessam nada", async () => {
  await db.exec("reset role; set app.uid = ''; set role anon");
  for (const t of ["empresas", "categorias", "produtos", "despesas", "vendas", "itens_venda", "usuarios"]) {
    await falha(`select id from ${t}`, [], /permission denied/);
  }
  await falha(REGISTRAR, [venda([item(null)])], /permission denied/);
});

it("vendas não podem ser editadas e a empresa só troca o logotipo", async () => {
  await registrar(venda([item(null)]));
  for (const sql of ["update vendas set desconto_centavos = 1", "delete from vendas",
    "update itens_venda set quantidade = 9", "update empresas set nome = 'Outra'",
    "update empresas set ultimo_numero_venda = 0",
    "update usuarios set perfil = 'administrador'", "delete from usuarios"]) {
    await falha(sql, [], /permission denied/);
  }
  await db.exec("update empresas set logotipo_caminho = 'x'");
});

it("registra a venda, copia o cadastro e baixa o estoque", async () => {
  const c = (await um<{ id: string }>("insert into categorias (nome, descricao) values ('Consoles', 'D') returning id")).id;
  const p = await novoProduto(5, "Console", c);
  const id = await registrar(venda([item(p, 2, { preco_venda_centavos: 1900 }), item(null, 3)], {
    forma_pagamento: "credito", taxa_centesimos: 349, desconto_centavos: 100, cliente: " Ana ",
  }));
  expect(await estoque(p)).toBe(3);
  expect(await um("select numero, taxa_centesimos, cliente, status from vendas where id = $1", [id]))
    .toEqual({ numero: 1, taxa_centesimos: 349, cliente: "Ana", status: "concluida" });
  await db.exec("update produtos set nome = 'Mudou'; delete from categorias");
  expect((await db.query("select nome, descricao, categoria_nome, preco_venda_centavos::int as preco from itens_venda order by posicao")).rows).toEqual([
    { nome: "Console", descricao: "Do cadastro", categoria_nome: "Consoles", preco: 1900 },
    { nome: "Digitado", descricao: "Manual", categoria_nome: null, preco: 2000 },
  ]);
  const segunda = await registrar(venda([item(null)]));
  expect(await um("select numero from vendas where id = $1", [segunda])).toEqual({ numero: 2 });
});

it("falta de estoque desfaz tudo, somando itens repetidos", async () => {
  const [p, q] = [await novoProduto(5), await novoProduto(1, "Raro")];
  await falha(REGISTRAR, [venda([item(p, 3), item(p, 3)])], "há 5 em estoque");
  await falha(REGISTRAR, [venda([item(p, 1), item(q, 2)])], "Raro: há 1 em estoque");
  expect([await estoque(p), await estoque(q)]).toEqual([5, 1]);
  expect((await db.query("select * from vendas")).rows).toEqual([]);
});

it("recusa vendas inválidas e zera a taxa quando não se aplica", async () => {
  await falha(REGISTRAR, [venda([])], "pelo menos um item");
  await falha(REGISTRAR, [venda([item(null)], { desconto_centavos: 2001 })], "desconto");
  await falha(REGISTRAR, [venda([item(null)], { desconto_centavos: -1 })]);
  await falha(REGISTRAR, [venda([item(null, 0)])], "dados inválidos");
  await falha(REGISTRAR, [venda([item(null, 1, { descricao: " " })])], "dados inválidos");
  await falha(REGISTRAR, [venda([item(null, 1, { origem: "catalogo" })])], "dados inválidos");
  await falha(REGISTRAR, [venda([item(null)], { forma_pagamento: "cheque" })]);
  for (const extra of [{ forma_pagamento: "pix" }, { forma_pagamento: "debito", taxa_repassada: true }]) {
    const id = await registrar(venda([item(null)], { ...extra, taxa_centesimos: 300 }));
    expect(await um("select taxa_centesimos from vendas where id = $1", [id])).toEqual({ taxa_centesimos: 0 });
  }
});

it("cancela uma única vez e devolve o estoque, mesmo com produto excluído", async () => {
  const [p, q] = [await novoProduto(5), await novoProduto(5)];
  const id = await registrar(venda([item(p, 2), item(p, 1), item(q, 1), item(null)]));
  await db.query("delete from produtos where id = $1", [q]);
  await db.query("select cancelar_venda($1)", [id]);
  expect(await estoque(p)).toBe(5);
  expect(await um("select status from vendas where id = $1", [id])).toEqual({ status: "cancelada" });
  await falha("select cancelar_venda($1)", [id], "já foi cancelada");
  expect(await estoque(p)).toBe(5);
});

it("não aceita CNPJ repetido", async () => {
  await db.exec("reset role; set role anon");
  expect(await um("select cnpj_disponivel('11222333000181') as a, cnpj_disponivel('11444777000161') as b"))
    .toEqual({ a: false, b: true });
  await db.exec("reset role");
  await falha("insert into auth.users values (gen_random_uuid(), 'x@x.com', $1)",
    [{ nome_empresa: "X", cnpj: "11222333000181" }], /empresas_cnpj_key/);
});

it("o funcionário vende e só enxerga as próprias vendas", async () => {
  const p = await novoProduto(5);
  await db.exec("insert into despesas (nome, descricao, valor_centavos, data) values ('x', 'x', 1, now())");
  const doAdmin = await registrar(venda([item(p)]));

  await entrar(F);
  const dele = await registrar(venda([item(p, 2)]));
  expect(await estoque(p)).toBe(2);
  expect((await db.query("select id, vendedor_id from vendas")).rows).toEqual([{ id: dele, vendedor_id: F }]);
  expect((await db.query("select venda_id from itens_venda")).rows).toEqual([{ venda_id: dele }]);
  expect((await db.query("select * from despesas")).rows).toEqual([]);
  expect((await db.query("select id from usuarios")).rows).toEqual([{ id: F }]);

  expect((await db.query("update produtos set preco_venda_centavos = 1")).affectedRows).toBe(0);
  expect((await db.query("delete from produtos")).affectedRows).toBe(0);
  expect((await db.query("update empresas set logotipo_caminho = 'x'")).affectedRows).toBe(0);
  await falha("insert into categorias (nome, descricao) values ('x', 'x')", [], /row-level security/);
  await falha("insert into despesas (nome, descricao, valor_centavos, data) values ('x', 'x', 1, now())", [], /row-level security/);
  for (const v of [dele, doAdmin]) await falha("select cancelar_venda($1)", [v], "Só administradores");
  await falha("select alterar_usuario($1, 'F', 'administrador', true)", [F], "Só administradores");

  await entrar(A);
  expect((await db.query("select id from vendas")).rows).toHaveLength(2);
});

it("o administrador muda perfis e corta acessos, mas não o próprio", async () => {
  await falha("select alterar_usuario($1, 'A', 'funcionario', true)", [A], "próprio perfil");
  await falha("select alterar_usuario($1, 'A', 'administrador', false)", [A], "próprio perfil");
  await db.query("select alterar_usuario($1, 'Novo nome', 'administrador', true)", [A]);
  await falha("select alterar_usuario($1, 'B', 'funcionario', true)", [B], "não encontrada");

  await db.query("select alterar_usuario($1, 'F', 'funcionario', false)", [F]);
  await entrar(F);
  for (const t of ["empresas", "produtos", "vendas", "usuarios"]) {
    expect((await db.query(`select id from ${t}`)).rows, t).toEqual([]);
  }
  await falha(REGISTRAR, [venda([item(null)])], "Entre na sua conta");

  await entrar(A);
  await db.query("select alterar_usuario($1, 'F', 'administrador', true)", [F]);
  await entrar(F);
  await db.exec("insert into categorias (nome, descricao) values ('x', 'x')");
});

it("quem se cadastra sem empresa fica sem acesso, mesmo alegando pertencer a uma", async () => {
  const empresa = (await um<{ id: string }>("select id from empresas")).id;
  const X = "00000000-0000-0000-0000-0000000000cc";
  await db.exec("reset role");
  await db.query("insert into auth.users values ($1, 'x@x.com', $2)", [X, { empresa_id: empresa, perfil: "administrador" }]);
  await entrar(X);
  expect((await db.query("select * from empresas")).rows).toEqual([]);
  await falha(REGISTRAR, [venda([item(null)])], "Entre na sua conta");
});

it("o funcionário só vende do catálogo, sem ver custos nem mudar preços", async () => {
  const p = await novoProduto(5);
  await registrar(venda([item(p, 1, { preco_venda_centavos: 1500 })]));
  await falha(REGISTRAR, [venda([item(null, 1, { preco_compra_centavos: null })])], "Informe o preço de compra");

  await entrar(F);
  await falha("select preco_compra_centavos from produtos", [], /permission denied/);
  await falha("select preco_compra_centavos from itens_venda", [], /permission denied/);
  await falha("select id from produtos where preco_compra_centavos > 0", [], /permission denied/);
  expect((await db.query("select * from custos_produtos()")).rows).toEqual([]);
  await falha(REGISTRAR, [venda([item(null)])], "itens manuais");
  await falha(REGISTRAR, [venda([item(p), item(null)])], "itens manuais");
  await falha(REGISTRAR, [venda([item(p, 1, { preco_venda_centavos: 1999 })])], "diferente do cadastro");
  const dele = await registrar(venda([item(p, 1, { preco_compra_centavos: 1 })]));
  expect((await db.query("select * from custos_itens_venda()")).rows).toEqual([]);
  expect(await estoque(p)).toBe(3);

  await entrar(A);
  expect(await um("select preco_compra_centavos::int as c from custos_itens_venda() where venda_id = $1", [dele]))
    .toEqual({ c: 1000 });
  expect(await um("select preco_compra_centavos::int as c from custos_produtos()")).toEqual({ c: 1000 });
});

it("limita o desconto do funcionário a 5%, mas não o do administrador", async () => {
  await registrar(venda([item(null)], { desconto_centavos: 2000 }));
  await entrar(F);
  await entrar(A);
  const p = await novoProduto(5);
  await entrar(F);
  await falha(REGISTRAR, [venda([item(p)], { desconto_centavos: 101 })], "desconto máximo é de 5%");
  await registrar(venda([item(p)], { desconto_centavos: 100 }));
});

it("o primeiro acesso é concluído só pela própria pessoa", async () => {
  await db.exec("reset role; update usuarios set senha_provisoria = true");
  await entrar(F);
  await falha("update usuarios set senha_provisoria = false", [], /permission denied/);
  await db.query("select concluir_primeiro_acesso()");
  await db.exec("reset role");
  const linhas = (await db.query("select id from usuarios where not senha_provisoria")).rows;
  expect(linhas).toEqual([{ id: F }]);
});

it("a senha do funcionário só muda com autorização do administrador", async () => {
  const trocar = "update auth.users set encrypted_password = $1 where id = $2";
  await falha("insert into trocas_de_senha_autorizadas (usuario_id) values ($1)", [F], /permission denied/);
  await db.exec("reset role");
  await falha(trocar, ["x", F], "Só o administrador");
  await db.query(trocar, ["x", A]); // administradores trocam a própria

  await db.exec("set role service_role");
  await db.query("insert into trocas_de_senha_autorizadas (usuario_id) values ($1)", [F]);
  await db.exec("reset role");
  await db.query(trocar, ["y", F]);
  await falha(trocar, ["z", F], "Só o administrador"); // a autorização vale uma vez
});

it("o reset do banco apaga todos os dados", async () => {
  await registrar(venda([item(await novoProduto(2))]));
  await db.exec("reset role");
  await db.exec(readFileSync(new URL("../scripts/reset-banco.sql", import.meta.url), "utf8"));
  for (const t of ["empresas", "usuarios", "produtos", "vendas", "itens_venda", "compras", "auth.users"]) {
    expect((await db.query(`select 1 from ${t}`)).rows, t).toEqual([]);
  }
});

it("registra compras no cadastro e na reposição, mas não em vendas e cancelamentos", async () => {
  const total = async () => Number((await um<{ t: string }>(
    "select coalesce(sum(quantidade * custo_unitario_centavos), 0) as t from compras")).t);
  const p = await novoProduto(5); // custo 1000
  expect(await total()).toBe(5000);
  const v = await registrar(venda([item(p, 2)]));
  await db.query("select cancelar_venda($1)", [v]);
  await registrar(venda([item(p, 1)]));
  expect(await total()).toBe(5000);
  await db.query("update produtos set quantidade = quantidade + 3, preco_compra_centavos = 2000 where id = $1", [p]);
  expect(await total()).toBe(11000);
  // Correção para menos desfaz o lançamento mais recente.
  await db.query("update produtos set quantidade = quantidade - 2 where id = $1", [p]);
  expect(await total()).toBe(7000);

  await falha("delete from compras", [], /permission denied/);
  await entrar(F);
  expect((await db.query("select id from compras")).rows).toEqual([]);
  await entrar(B);
  expect((await db.query("select id from compras")).rows).toEqual([]);
});

it("excluir o produto desfaz só o que ainda não foi vendido", async () => {
  const p = await novoProduto(4);
  await registrar(venda([item(p, 3)]));
  await db.query("delete from produtos where id = $1", [p]);
  expect((await db.query("select quantidade from compras")).rows).toEqual([{ quantidade: 3 }]);
});

it("a data da compra define o mês e pode ser corrigida", async () => {
  const p = await novoProduto(2);
  const datas = async () => (await db.query<{ data: string; quantidade: number }>(
    "select data::text, quantidade from compras order by criado_em")).rows;
  await db.query("update produtos set data_compra = '2020-03-10' where id = $1", [p]);
  expect(await datas()).toEqual([{ data: "2020-03-10", quantidade: 2 }]);
  await db.query("update produtos set quantidade = 5, data_compra = '2020-04-01' where id = $1", [p]);
  expect(await datas()).toEqual([{ data: "2020-03-10", quantidade: 2 }, { data: "2020-04-01", quantidade: 3 }]);
  await falha("update produtos set data_compra = '2999-01-01' where id = $1", [p], "futura");
  // Lançado neste mês com data antiga: a correção de estoque ainda alcança.
  await db.query("update produtos set quantidade = 4 where id = $1", [p]);
  expect((await datas())[1].quantidade).toBe(2);
});

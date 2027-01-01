-- Apaga todos os dados e mantém a estrutura. Um único bloco: ou apaga tudo, ou nada.
do $$
begin
  -- Leva junto usuários, categorias, produtos, despesas, vendas e itens.
  truncate public.empresas cascade;
  -- Contas de login.
  delete from auth.users;
end $$;

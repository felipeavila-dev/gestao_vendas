-- Sem convites: o administrador cadastra a pessoa com uma senha inicial.
-- senha_provisoria marca quem ainda não passou pela tela de primeiro acesso.
alter table public.usuarios add column senha_provisoria boolean not null default false;

-- Vale só para a própria pessoa: trocou a senha ou preferiu manter a que recebeu.
create function public.concluir_primeiro_acesso() returns void
language sql security definer set search_path = ''
as $$ update public.usuarios set senha_provisoria = false where id = (select auth.uid()) and ativo $$;

revoke execute on function public.concluir_primeiro_acesso() from public, anon, authenticated;
grant execute on function public.concluir_primeiro_acesso() to authenticated;

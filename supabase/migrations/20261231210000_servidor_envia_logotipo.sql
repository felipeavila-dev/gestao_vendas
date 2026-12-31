-- O servidor grava o logotipo escolhido no cadastro, quando ainda não há sessão.
grant select on public.empresas to service_role;
grant update (logotipo_caminho) on public.empresas to service_role;

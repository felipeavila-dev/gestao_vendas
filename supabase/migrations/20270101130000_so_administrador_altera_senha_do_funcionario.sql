-- A senha do funcionário só muda quando um administrador pede. O Supabase Auth não diz ao
-- banco quem pediu a troca, então o servidor registra antes uma autorização de curta duração.
create table public.trocas_de_senha_autorizadas (
  usuario_id uuid primary key references public.usuarios (id) on delete cascade,
  expira_em timestamptz not null default now() + interval '1 minute'
);
alter table public.trocas_de_senha_autorizadas enable row level security;
revoke all on public.trocas_de_senha_autorizadas from anon, authenticated;
grant select, insert, update, delete on public.trocas_de_senha_autorizadas to service_role;

create function public.proteger_senha_do_funcionario() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if exists (select 1 from public.usuarios where id = new.id and perfil = 'funcionario') then
    -- A autorização vale para uma única troca.
    delete from public.trocas_de_senha_autorizadas where usuario_id = new.id and expira_em > now();
    if not found then
      raise exception 'Só o administrador pode alterar a senha do funcionário.';
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.proteger_senha_do_funcionario() from public, anon, authenticated;

create trigger proteger_senha_do_funcionario before update of encrypted_password on auth.users
  for each row when (old.encrypted_password is distinct from new.encrypted_password)
  execute function public.proteger_senha_do_funcionario();

-- Registra as compras de estoque, para saber quanto foi gasto em cada mês.
create table public.compras (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas (id) on delete cascade,
  produto_id uuid,
  nome text not null,
  data date not null default ((now() at time zone 'America/Sao_Paulo')::date),
  quantidade integer not null check (quantidade > 0),
  custo_unitario_centavos bigint not null check (custo_unitario_centavos between 0 and 99999999999),
  criado_em timestamptz not null default clock_timestamp(),
  foreign key (empresa_id, produto_id) references public.produtos (empresa_id, id)
    on delete set null (produto_id)
);
create index on public.compras (empresa_id, data);
create index on public.compras (empresa_id, produto_id);

-- Só o administrador lê (há custo). Quem grava é o gatilho.
alter table public.compras enable row level security;
revoke all on public.compras from anon, authenticated;
grant select on public.compras to authenticated;
create policy "administrador le as compras" on public.compras
  for select to authenticated
  using (empresa_id = (select public.empresa_atual()) and (select public.eh_administrador()));

create function public.registrar_compra() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_inicio_do_mes date := date_trunc('month', now() at time zone 'America/Sao_Paulo')::date;
  v_retirar integer := 0;
  v_compra public.compras;
begin
  if tg_op = 'INSERT' then
    if new.quantidade > 0 then
      insert into public.compras (empresa_id, produto_id, nome, quantidade, custo_unitario_centavos)
      values (new.empresa_id, new.id, new.nome, new.quantidade, new.preco_compra_centavos);
    end if;
    return new;
  end if;

  if tg_op = 'DELETE' then
    v_retirar := old.quantidade;
  elsif new.quantidade > old.quantidade then
    insert into public.compras (empresa_id, produto_id, nome, quantidade, custo_unitario_centavos)
    values (new.empresa_id, new.id, new.nome, new.quantidade - old.quantidade, new.preco_compra_centavos);
  else
    v_retirar := old.quantidade - new.quantidade;
    -- Sem estoque novo, mudar o preço é correção do que foi lançado no mês.
    if new.preco_compra_centavos <> old.preco_compra_centavos then
      update public.compras set custo_unitario_centavos = new.preco_compra_centavos
        where empresa_id = old.empresa_id and produto_id = old.id and data >= v_inicio_do_mes;
    end if;
  end if;

  -- Reduzir o estoque à mão ou excluir o produto desfaz lançamentos do mês atual, do mais
  -- recente ao mais antigo. Meses anteriores não mudam.
  for v_compra in
    select * from public.compras
    where empresa_id = old.empresa_id and produto_id = old.id and data >= v_inicio_do_mes
    order by criado_em desc, id
  loop
    exit when v_retirar <= 0;
    if v_compra.quantidade <= v_retirar then
      delete from public.compras where id = v_compra.id;
    else
      update public.compras set quantidade = quantidade - v_retirar where id = v_compra.id;
    end if;
    v_retirar := v_retirar - v_compra.quantidade;
  end loop;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end $$;
revoke execute on function public.registrar_compra() from public, anon, authenticated;

-- O WHEN limita às alterações feitas pela própria pessoa: dentro de registrar_venda e
-- cancelar_venda o usuário do banco é outro, então a venda não conta como compra.
create trigger compra_no_cadastro after insert on public.produtos
  for each row when (current_user = 'authenticated') execute function public.registrar_compra();
create trigger compra_na_edicao after update of quantidade, preco_compra_centavos on public.produtos
  for each row when (current_user = 'authenticated') execute function public.registrar_compra();
create trigger compra_na_exclusao before delete on public.produtos
  for each row when (current_user = 'authenticated') execute function public.registrar_compra();

-- Produtos já cadastrados: o que está em estoque mais o que foi vendido, na data do cadastro.
insert into public.compras (empresa_id, produto_id, nome, data, quantidade, custo_unitario_centavos, criado_em)
select p.empresa_id, p.id, p.nome, (p.criado_em at time zone 'America/Sao_Paulo')::date,
  p.quantidade + coalesce(v.vendida, 0), p.preco_compra_centavos, p.criado_em
from public.produtos p
left join (
  select i.produto_id, sum(i.quantidade)::integer as vendida
  from public.itens_venda i
  join public.vendas s on s.id = i.venda_id and s.status = 'concluida'
  group by i.produto_id
) v on v.produto_id = p.id
where p.quantidade + coalesce(v.vendida, 0) > 0;

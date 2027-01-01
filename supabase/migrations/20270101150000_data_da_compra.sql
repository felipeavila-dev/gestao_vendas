-- Data da compra informada no produto: a da última entrada de estoque.
alter table public.produtos add column data_compra date not null
  default ((now() at time zone 'America/Sao_Paulo')::date);
grant select (data_compra) on public.produtos to authenticated;

update public.produtos p set data_compra = coalesce(
  (select c.data from public.compras c where c.produto_id = p.id order by c.criado_em desc limit 1),
  (p.criado_em at time zone 'America/Sao_Paulo')::date);

create or replace function public.registrar_compra() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  -- Correções alcançam o que foi lançado neste mês, mesmo com data de compra anterior.
  v_inicio_do_mes timestamptz := date_trunc('month', now() at time zone 'America/Sao_Paulo')
    at time zone 'America/Sao_Paulo';
  v_retirar integer := 0;
  v_compra public.compras;
begin
  if tg_op <> 'DELETE' and new.data_compra > v_hoje then
    raise exception 'A data da compra não pode ser futura.';
  end if;

  if tg_op = 'INSERT' then
    if new.quantidade > 0 then
      insert into public.compras (empresa_id, produto_id, nome, data, quantidade, custo_unitario_centavos)
      values (new.empresa_id, new.id, new.nome, new.data_compra, new.quantidade, new.preco_compra_centavos);
    end if;
    return new;
  end if;

  if tg_op = 'DELETE' then
    v_retirar := old.quantidade;
  elsif new.quantidade > old.quantidade then
    insert into public.compras (empresa_id, produto_id, nome, data, quantidade, custo_unitario_centavos)
    values (new.empresa_id, new.id, new.nome, new.data_compra, new.quantidade - old.quantidade,
      new.preco_compra_centavos);
  else
    v_retirar := old.quantidade - new.quantidade;
    -- Sem estoque novo, mudar a data corrige a da última compra.
    if new.data_compra <> old.data_compra then
      update public.compras set data = new.data_compra where id = (
        select id from public.compras where empresa_id = old.empresa_id and produto_id = old.id
        order by criado_em desc, id limit 1);
    end if;
    if new.preco_compra_centavos <> old.preco_compra_centavos then
      update public.compras set custo_unitario_centavos = new.preco_compra_centavos
        where empresa_id = old.empresa_id and produto_id = old.id and criado_em >= v_inicio_do_mes;
    end if;
  end if;

  for v_compra in
    select * from public.compras
    where empresa_id = old.empresa_id and produto_id = old.id and criado_em >= v_inicio_do_mes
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

drop trigger compra_na_edicao on public.produtos;
create trigger compra_na_edicao
  after update of quantidade, preco_compra_centavos, data_compra on public.produtos
  for each row when (current_user = 'authenticated') execute function public.registrar_compra();

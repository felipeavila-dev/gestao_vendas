-- Item manual passa a ser exclusivo de administradores. As permissões da função não mudam.
create or replace function public.registrar_venda(p_venda jsonb) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_empresa uuid := public.empresa_atual();
  v_administrador boolean := public.eh_administrador();
  v_forma text := p_venda ->> 'forma_pagamento';
  v_repassada boolean := coalesce((p_venda ->> 'taxa_repassada')::boolean, false);
  v_desconto bigint := coalesce((p_venda ->> 'desconto_centavos')::bigint, 0);
  v_taxa integer := coalesce((p_venda ->> 'taxa_centesimos')::integer, 0);
  v_itens jsonb := p_venda -> 'itens';
  v_subtotal numeric;
  v_numero integer;
  v_venda uuid;
  v_pedido record;
  v_produto public.produtos;
begin
  if v_empresa is null then
    raise exception 'Entre na sua conta para registrar vendas.';
  end if;
  if v_itens is null or jsonb_typeof(v_itens) <> 'array' or jsonb_array_length(v_itens) = 0 then
    raise exception 'Adicione pelo menos um item.';
  end if;
  if exists (
    select 1 from jsonb_array_elements(v_itens) i
    where i ->> 'origem' = 'catalogo' and i ->> 'produto_id' is null
      or i ->> 'origem' = 'manual'
        and (i ->> 'produto_id' is not null or btrim(coalesce(i ->> 'descricao', '')) = '')
      or coalesce((i ->> 'quantidade')::integer, 0) < 1
  ) then
    raise exception 'Há um item com dados inválidos.';
  end if;
  -- Item manual tem preço livre; permitir ao funcionário contornaria o preço e o desconto máximo.
  if not v_administrador and exists (
    select 1 from jsonb_array_elements(v_itens) i where i ->> 'origem' is distinct from 'catalogo'
  ) then
    raise exception 'Só administradores podem vender itens manuais.';
  end if;
  if v_administrador and exists (
    select 1 from jsonb_array_elements(v_itens) i where i ->> 'preco_compra_centavos' is null
  ) then
    raise exception 'Informe o preço de compra.';
  end if;

  select sum((i ->> 'preco_venda_centavos')::numeric * (i ->> 'quantidade')::integer)
    into v_subtotal from jsonb_array_elements(v_itens) i;
  if v_desconto > v_subtotal then
    raise exception 'O desconto não pode ser maior que o subtotal.';
  end if;
  -- O funcionário pode dar no máximo 5% de desconto.
  if not v_administrador and v_desconto > floor(v_subtotal * 5 / 100) then
    raise exception 'O desconto máximo é de 5%%.';
  end if;
  if v_repassada or v_forma not in ('debito', 'credito') then
    v_taxa := 0;
  end if;

  -- Ordem fixa por id: duas vendas simultâneas não travam uma à outra.
  for v_pedido in
    select (i ->> 'produto_id')::uuid as produto_id, sum((i ->> 'quantidade')::integer) as quantidade
    from jsonb_array_elements(v_itens) i
    where i ->> 'produto_id' is not null
    group by 1 order by 1
  loop
    select * into v_produto from public.produtos
      where id = v_pedido.produto_id and empresa_id = v_empresa for update;
    if not found then
      raise exception 'Um dos produtos não existe mais no catálogo.';
    end if;
    -- O funcionário vende pelo preço do cadastro. Recusar, em vez de trocar o valor em
    -- silêncio, evita cobrar do cliente algo diferente do que foi registrado.
    if not v_administrador and exists (
      select 1 from jsonb_array_elements(v_itens) i
      where (i ->> 'produto_id')::uuid = v_produto.id
        and (i ->> 'preco_venda_centavos')::bigint is distinct from v_produto.preco_venda_centavos
    ) then
      raise exception '%: o preço de venda é diferente do cadastro. Atualize a página.', v_produto.nome;
    end if;
    if v_pedido.quantidade > v_produto.quantidade then
      raise exception '%: há % em estoque.', v_produto.nome, v_produto.quantidade;
    end if;
    update public.produtos set quantidade = quantidade - v_pedido.quantidade where id = v_produto.id;
  end loop;

  update public.empresas set ultimo_numero_venda = ultimo_numero_venda + 1
    where id = v_empresa returning ultimo_numero_venda into v_numero;

  insert into public.vendas (empresa_id, numero, vendedor_id, desconto_centavos, forma_pagamento,
    taxa_repassada, taxa_centesimos, data, cliente)
  values (v_empresa, v_numero, auth.uid(), v_desconto, v_forma,
    v_repassada and v_forma in ('debito', 'credito'), v_taxa,
    (p_venda ->> 'data')::date, nullif(btrim(p_venda ->> 'cliente'), ''))
  returning id into v_venda;

  -- Nos itens do catálogo, nome, descrição e categoria vêm do cadastro.
  insert into public.itens_venda (empresa_id, venda_id, posicao, origem, produto_id, nome, descricao,
    categoria_id, categoria_nome, preco_compra_centavos, preco_venda_centavos, quantidade)
  select v_empresa, v_venda, i.posicao, i.item ->> 'origem', p.id,
    coalesce(p.nome, btrim(i.item ->> 'nome')),
    case when p.id is null then btrim(i.item ->> 'descricao') else coalesce(p.descricao, '') end,
    c.id, c.nome,
    -- O custo enviado por um funcionário é ignorado.
    case when v_administrador then (i.item ->> 'preco_compra_centavos')::bigint
      else p.preco_compra_centavos end,
    (i.item ->> 'preco_venda_centavos')::bigint,
    (i.item ->> 'quantidade')::integer
  from jsonb_array_elements(v_itens) with ordinality as i (item, posicao)
  left join public.produtos p
    on p.id = (i.item ->> 'produto_id')::uuid and p.empresa_id = v_empresa
  left join public.categorias c
    on c.empresa_id = v_empresa
    and c.id = case when p.id is null then (i.item ->> 'categoria_id')::uuid else p.categoria_id end;

  return v_venda;
end $$;

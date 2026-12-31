-- Estrutura inicial: tabelas, isolamento por empresa, vendas e imagens.
-- Dinheiro em centavos; taxa em centésimos de percentual (3,49% = 349).

-- ---------------------------------------------------------------- Tabelas

create table public.empresas (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (btrim(nome) <> ''),
  cnpj text not null unique check (cnpj ~ '^[0-9A-Z]{12}[0-9]{2}$'),
  responsavel text,
  email text not null,
  logotipo_caminho text,
  ultimo_numero_venda integer not null default 0,
  criado_em timestamptz not null default now()
);

-- Pessoas com acesso. Quem sai é desativado, não excluído, para manter o histórico de vendas.
create table public.usuarios (
  id uuid primary key references auth.users (id) on delete cascade,
  empresa_id uuid not null references public.empresas (id) on delete cascade,
  nome text not null check (btrim(nome) <> ''),
  email text not null,
  perfil text not null check (perfil in ('administrador', 'funcionario')),
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  unique (empresa_id, id)
);

-- Empresa e perfil de quem está autenticado; quem está inativo não tem empresa.
-- SECURITY DEFINER evita recursão nas políticas.
create function public.empresa_atual() returns uuid
language sql stable security definer set search_path = ''
as $$ select empresa_id from public.usuarios where id = (select auth.uid()) and ativo $$;

create function public.eh_administrador() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.usuarios
    where id = (select auth.uid()) and ativo and perfil = 'administrador'
  )
$$;

create table public.categorias (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null default public.empresa_atual() references public.empresas (id) on delete cascade,
  nome text not null check (btrim(nome) <> ''),
  descricao text not null check (btrim(descricao) <> ''),
  criado_em timestamptz not null default now(),
  unique (empresa_id, id)
);

create table public.produtos (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null default public.empresa_atual() references public.empresas (id) on delete cascade,
  nome text not null check (btrim(nome) <> ''),
  numero_serie text,
  foto_caminho text,
  descricao text,
  categoria_id uuid,
  preco_compra_centavos bigint not null check (preco_compra_centavos between 0 and 99999999999),
  preco_venda_centavos bigint not null check (preco_venda_centavos between 1 and 99999999999),
  quantidade integer not null check (quantidade >= 0),
  criado_em timestamptz not null default now(),
  unique (empresa_id, id),
  -- A chave composta impede usar a categoria de outra empresa.
  foreign key (empresa_id, categoria_id) references public.categorias (empresa_id, id)
    on delete set null (categoria_id)
);

create table public.despesas (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null default public.empresa_atual() references public.empresas (id) on delete cascade,
  nome text not null check (btrim(nome) <> ''),
  descricao text not null check (btrim(descricao) <> ''),
  valor_centavos bigint not null check (valor_centavos between 1 and 99999999999),
  data date not null,
  criado_em timestamptz not null default now()
);

create table public.vendas (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas (id) on delete cascade,
  numero integer not null,
  vendedor_id uuid not null,
  desconto_centavos bigint not null check (desconto_centavos >= 0),
  forma_pagamento text not null
    check (forma_pagamento in ('pix', 'dinheiro', 'debito', 'credito', 'outros')),
  taxa_repassada boolean not null,
  taxa_centesimos integer not null check (taxa_centesimos between 0 and 10000),
  data date not null,
  cliente text,
  status text not null default 'concluida' check (status in ('concluida', 'cancelada')),
  criado_em timestamptz not null default now(),
  cancelado_em timestamptz,
  unique (empresa_id, numero),
  unique (empresa_id, id),
  foreign key (empresa_id, vendedor_id) references public.usuarios (empresa_id, id),
  check (taxa_centesimos = 0 or (forma_pagamento in ('debito', 'credito') and not taxa_repassada))
);

-- Guarda uma cópia dos dados do produto no momento da venda.
create table public.itens_venda (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null,
  venda_id uuid not null,
  posicao integer not null,
  origem text not null check (origem in ('catalogo', 'manual')),
  produto_id uuid,
  nome text not null check (btrim(nome) <> ''),
  descricao text not null,
  categoria_id uuid,
  categoria_nome text,
  -- Nulo quando um funcionário vende um item manual: o administrador informa depois.
  preco_compra_centavos bigint check (preco_compra_centavos between 0 and 99999999999),
  preco_venda_centavos bigint not null check (preco_venda_centavos between 1 and 99999999999),
  quantidade integer not null check (quantidade between 1 and 999999),
  unique (venda_id, posicao),
  check (preco_compra_centavos is not null or origem = 'manual'),
  foreign key (empresa_id, venda_id) references public.vendas (empresa_id, id) on delete cascade,
  foreign key (empresa_id, produto_id) references public.produtos (empresa_id, id)
    on delete set null (produto_id),
  foreign key (empresa_id, categoria_id) references public.categorias (empresa_id, id)
    on delete set null (categoria_id)
);

create index on public.usuarios (empresa_id);
create index on public.vendas (empresa_id, vendedor_id);
create index on public.produtos (empresa_id, categoria_id);
create index on public.despesas (empresa_id, data desc);
create index on public.vendas (empresa_id, data desc);
create index on public.itens_venda (empresa_id, venda_id);
create index on public.itens_venda (empresa_id, produto_id);
create index on public.itens_venda (empresa_id, categoria_id);

-- ---------------------------------------- Isolamento por empresa e perfil

alter table public.empresas enable row level security;
alter table public.usuarios enable row level security;
alter table public.categorias enable row level security;
alter table public.produtos enable row level security;
alter table public.despesas enable row level security;
alter table public.vendas enable row level security;
alter table public.itens_venda enable row level security;

create policy "le a propria empresa" on public.empresas
  for select to authenticated using (id = (select public.empresa_atual()));
create policy "administrador altera a empresa" on public.empresas
  for update to authenticated
  using (id = (select public.empresa_atual()) and (select public.eh_administrador()))
  with check (id = (select public.empresa_atual()) and (select public.eh_administrador()));

create policy "administrador ve a equipe e cada um se ve" on public.usuarios
  for select to authenticated
  using (empresa_id = (select public.empresa_atual()) and ((select public.eh_administrador()) or id = (select auth.uid())));

-- O funcionário consulta o catálogo para vender, mas não o altera.
create policy "le as categorias" on public.categorias
  for select to authenticated using (empresa_id = (select public.empresa_atual()));
create policy "administrador gerencia categorias" on public.categorias
  for all to authenticated
  using (empresa_id = (select public.empresa_atual()) and (select public.eh_administrador()))
  with check (empresa_id = (select public.empresa_atual()) and (select public.eh_administrador()));
create policy "le os produtos" on public.produtos
  for select to authenticated using (empresa_id = (select public.empresa_atual()));
create policy "administrador gerencia produtos" on public.produtos
  for all to authenticated
  using (empresa_id = (select public.empresa_atual()) and (select public.eh_administrador()))
  with check (empresa_id = (select public.empresa_atual()) and (select public.eh_administrador()));
create policy "administrador gerencia despesas" on public.despesas
  for all to authenticated
  using (empresa_id = (select public.empresa_atual()) and (select public.eh_administrador()))
  with check (empresa_id = (select public.empresa_atual()) and (select public.eh_administrador()));

create policy "administrador le todas as vendas e funcionario as suas" on public.vendas
  for select to authenticated
  using (empresa_id = (select public.empresa_atual()) and ((select public.eh_administrador()) or vendedor_id = (select auth.uid())));
-- A consulta a vendas já passa pela política acima.
create policy "le os itens das vendas visiveis" on public.itens_venda
  for select to authenticated
  using (empresa_id = (select public.empresa_atual()) and venda_id in (select id from public.vendas));

-- Vendas e usuários só mudam por funções; na empresa, só o logotipo é editável.
revoke all on public.empresas, public.usuarios, public.categorias, public.produtos, public.despesas,
  public.vendas, public.itens_venda from anon, authenticated;
grant select on public.empresas, public.usuarios, public.categorias, public.despesas, public.vendas to authenticated;
-- Sem preco_compra_centavos: o custo só é lido por administradores, pelas funções custos_*.
grant select (id, empresa_id, nome, numero_serie, foto_caminho, descricao, categoria_id,
  preco_venda_centavos, quantidade, criado_em) on public.produtos to authenticated;
grant select (id, empresa_id, venda_id, posicao, origem, produto_id, nome, descricao, categoria_id,
  categoria_nome, preco_venda_centavos, quantidade) on public.itens_venda to authenticated;
grant update (logotipo_caminho) on public.empresas to authenticated;
grant insert, update, delete on public.categorias, public.produtos, public.despesas to authenticated;
-- O servidor inclui a pessoa convidada depois de conferir que quem convida é administrador.
grant select, insert on public.usuarios to service_role;

-- ------------------------------------------------------ Empresa e equipe

-- Quem se cadastra cria a empresa e vira administrador. Pessoas convidadas não trazem
-- nome_empresa: ficam sem acesso até o servidor incluí-las em usuarios. Nunca confie em
-- empresa ou perfil vindos de raw_user_meta_data, que o próprio usuário preenche.
create function public.criar_empresa_do_usuario() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_empresa uuid;
  v_responsavel text := nullif(btrim(new.raw_user_meta_data ->> 'responsavel'), '');
begin
  if new.raw_user_meta_data ->> 'nome_empresa' is null then
    return new;
  end if;
  insert into public.empresas (nome, cnpj, responsavel, email)
  values (
    btrim(new.raw_user_meta_data ->> 'nome_empresa'),
    new.raw_user_meta_data ->> 'cnpj',
    v_responsavel,
    new.email
  ) returning id into v_empresa;
  insert into public.usuarios (id, empresa_id, nome, email, perfil)
  values (new.id, v_empresa, coalesce(v_responsavel, 'Administrador'), new.email, 'administrador');
  return new;
end $$;

create trigger criar_empresa after insert on auth.users
  for each row execute function public.criar_empresa_do_usuario();

-- Permite avisar "CNPJ já cadastrado" antes de criar a conta.
create function public.cnpj_disponivel(p_cnpj text) returns boolean
language sql stable security definer set search_path = ''
as $$ select not exists (select 1 from public.empresas where cnpj = p_cnpj) $$;

create function public.alterar_usuario(p_id uuid, p_nome text, p_perfil text, p_ativo boolean) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_empresa uuid := public.empresa_atual();
  v_usuario public.usuarios;
begin
  -- A trava impede que dois administradores se rebaixem ao mesmo tempo.
  perform 1 from public.empresas where id = v_empresa for update;
  if not public.eh_administrador() then
    raise exception 'Só administradores podem alterar a equipe.';
  end if;
  select * into v_usuario from public.usuarios where id = p_id and empresa_id = v_empresa;
  if not found then
    raise exception 'Pessoa não encontrada.';
  end if;
  -- Assim sempre resta ao menos um administrador ativo: quem está alterando.
  if p_id = auth.uid() and (p_perfil <> v_usuario.perfil or not p_ativo) then
    raise exception 'Você não pode mudar o próprio perfil nem desativar o próprio acesso.';
  end if;
  update public.usuarios set nome = btrim(p_nome), perfil = p_perfil, ativo = p_ativo where id = p_id;
end $$;

-- ------------------------------------------------------------------ Vendas

-- Registra a venda e baixa o estoque na mesma transação.
create function public.registrar_venda(p_venda jsonb) returns uuid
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

-- Cancela a venda inteira e devolve ao estoque os itens do catálogo.
create function public.cancelar_venda(p_venda_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_empresa uuid := public.empresa_atual();
  v_status text;
begin
  if not public.eh_administrador() then
    raise exception 'Só administradores podem cancelar vendas.';
  end if;
  select status into v_status from public.vendas
    where id = p_venda_id and empresa_id = v_empresa for update;
  if not found then
    raise exception 'Venda não encontrada.';
  end if;
  if v_status = 'cancelada' then
    raise exception 'Esta venda já foi cancelada.';
  end if;

  perform 1 from public.produtos
    where empresa_id = v_empresa
      and id in (select produto_id from public.itens_venda where venda_id = p_venda_id)
    order by id for update;
  update public.produtos p set quantidade = p.quantidade + i.quantidade
  from (
    select produto_id, sum(quantidade) as quantidade from public.itens_venda
    where venda_id = p_venda_id and produto_id is not null group by produto_id
  ) i
  where p.id = i.produto_id and p.empresa_id = v_empresa;

  update public.vendas set status = 'cancelada', cancelado_em = now() where id = p_venda_id;
end $$;

-- Custos, que o funcionário não pode ver.
create function public.custos_produtos() returns table (produto_id uuid, preco_compra_centavos bigint)
language sql stable security definer set search_path = ''
as $$
  select id, preco_compra_centavos from public.produtos
  where empresa_id = public.empresa_atual() and public.eh_administrador()
$$;

create function public.custos_itens_venda() returns table (item_id uuid, venda_id uuid, preco_compra_centavos bigint)
language sql stable security definer set search_path = ''
as $$
  select id, venda_id, preco_compra_centavos from public.itens_venda
  where empresa_id = public.empresa_atual() and public.eh_administrador()
$$;

-- Completa o custo que faltava. Não altera um custo já informado.
create function public.informar_custo_item(p_item_id uuid, p_custo_centavos bigint) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.eh_administrador() then
    raise exception 'Só administradores podem informar o custo.';
  end if;
  if p_custo_centavos is null then
    raise exception 'Informe o preço de compra.';
  end if;
  update public.itens_venda set preco_compra_centavos = p_custo_centavos
    where id = p_item_id and empresa_id = public.empresa_atual() and preco_compra_centavos is null;
  if not found then
    raise exception 'O custo deste item já foi informado.';
  end if;
end $$;

revoke execute on function public.empresa_atual(), public.eh_administrador(),
  public.criar_empresa_do_usuario(), public.cnpj_disponivel(text),
  public.alterar_usuario(uuid, text, text, boolean),
  public.custos_produtos(), public.custos_itens_venda(), public.informar_custo_item(uuid, bigint),
  public.registrar_venda(jsonb), public.cancelar_venda(uuid) from public, anon, authenticated;
grant execute on function public.empresa_atual(), public.eh_administrador(),
  public.alterar_usuario(uuid, text, text, boolean),
  public.custos_produtos(), public.custos_itens_venda(), public.informar_custo_item(uuid, bigint),
  public.registrar_venda(jsonb), public.cancelar_venda(uuid) to authenticated;
grant execute on function public.cnpj_disponivel(text) to anon, authenticated;

-- ----------------------------------------------------------------- Imagens

-- Logotipos e fotos ficam em {empresa_id}/arquivo, em um bucket privado.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('imagens', 'imagens', false, 2097152, array['image/webp', 'image/png', 'image/jpeg']);

create policy "le as imagens da empresa" on storage.objects
  for select to authenticated
  using (bucket_id = 'imagens' and (storage.foldername(name))[1] = (select public.empresa_atual())::text);
create policy "administrador gerencia as imagens" on storage.objects
  for all to authenticated
  using (bucket_id = 'imagens' and (select public.eh_administrador())
    and (storage.foldername(name))[1] = (select public.empresa_atual())::text)
  with check (bucket_id = 'imagens' and (select public.eh_administrador())
    and (storage.foldername(name))[1] = (select public.empresa_atual())::text);

# Gestão de Vendas

Sistema web para pequenas empresas gerenciarem compra e venda de produtos, estoque e despesas. O primeiro uso é em comércio de tecnologia (notebooks, computadores, consoles), mas o sistema deve servir a qualquer comércio: não fixe no código termos, categorias ou campos específicos de tecnologia.

## Fase atual: 2 (banco de dados)

1. **Interface:** aprovada pelo usuário em 31/12/2026. Não mude telas sem pedido.
2. **Banco de dados (atual):**
   - [x] Estrutura, segurança e funções de venda em `supabase/migrations/`
   - [x] Projeto criado no Supabase (`gestao_vendas_app`) e estrutura inicial aplicada
   - [x] Perfis de acesso e tela de equipe, com dados de teste
   - [ ] Login, cadastro, cadastro da equipe e recuperação de senha com o Supabase Auth (implementados; falta testar com contas reais)
   - [ ] `lib/dados/` e imagens usando o Supabase (implementados; falta testar com contas reais)

Atualize esta lista a cada passo.

## Tecnologias

- **Next.js** (App Router) com **TypeScript** em modo `strict`
- **Tailwind CSS** e **shadcn/ui** para a interface; **lucide-react** para ícones
- **next-themes** para os modos claro e escuro
- **React Hook Form** e **Zod** para formulários e validação
- **Recharts** para gráficos
- **jsPDF** e **jspdf-autotable** para PDFs, carregados só quando usados
- **date-fns** com locale `ptBR` para datas
- **Vitest** para testar as regras de cálculo
- **npm** como gerenciador de pacotes
- **Fase 2: Supabase** (PostgreSQL, Auth e Storage). Os dados são relacionais e os relatórios dependem de agregações, o que favorece o PostgreSQL. O Supabase também cobre login e armazenamento de imagens, sem serviços separados.

Use as versões estáveis mais recentes ao criar o projeto.

## Estrutura

```
src/
  app/
    (auth)/login, cadastro, recuperar-senha, redefinir-senha
    (app)/dashboard, produtos, categorias, despesas, vendas, relatorios, equipe, perfil
  components/
    ui/        # componentes do shadcn/ui
    ...        # componentes próprios, agrupados por funcionalidade
  lib/
    calculos/  # lucro, taxas e totais: funções puras e testadas
    dados/     # único ponto de acesso a dados
    mocks/     # dados de teste
    pdf/       # comprovante e relatórios em PDF
    validacoes/ # schemas Zod
  types/
```

- As telas nunca importam de `mocks/`. Elas usam as funções assíncronas de `lib/dados/`, para que a fase 2 troque apenas essa camada.
- Os cálculos ficam somente em `lib/calculos/`, nunca dentro de componentes.

## Convenções

- Interface, rotas e termos de domínio em português do Brasil, com acentuação correta nos textos. Identificadores no código sem acento.
- **Dinheiro:** inteiro em centavos (`precoVendaCentavos`), nunca ponto flutuante. Formate como R$ só na exibição.
- **Taxa da maquininha:** percentual em centésimos (3,49% = `349`).
- **Datas:** exibição em `dd/MM/yyyy`, fuso `America/Sao_Paulo`. Data de venda e de despesa são dias, sem horário (`yyyy-MM-dd`).
- **CNPJ:** aceite o formato numérico e o alfanumérico (12 caracteres alfanuméricos + 2 dígitos verificadores). Guarde como texto, sem máscara, e valide os dígitos verificadores.

## Funcionalidades

Campos são obrigatórios, salvo quando marcados como opcionais.

### Login
E-mail e senha, com link "Esqueci minha senha".

### Recuperação de senha
1. O usuário informa o e-mail e recebe um link de redefinição.
2. Pelo link, define a nova senha e a confirmação.

A mensagem após o envio é a mesma, exista ou não uma conta com aquele e-mail. Na fase 1, o envio é simulado.

### Perfis de acesso
- **Administrador:** faz tudo. Quem cadastra a empresa é o primeiro administrador.
- **Funcionário:** só registra vendas, consulta as próprias vendas (com comprovante) e gera relatório das próprias vendas. Não cancela vendas e não acessa dashboard, produtos, categorias, despesas nem equipe.
- **O funcionário não vê preço de compra nem lucro**, em nenhuma tela ou PDF, e vende **somente itens do catálogo**, pelo preço cadastrado. O item manual é exclusivo do administrador. No banco, ninguém lê `preco_compra_centavos` direto das tabelas (não use `select *` em `produtos` e `itens_venda`): administradores usam `custos_produtos()` e `custos_itens_venda()`.
- **Desconto do funcionário:** no máximo 5% do subtotal (`LIMITE_DESCONTO_FUNCIONARIO` e `registrar_venda`). O administrador não tem limite além do subtotal.
- **Custo pendente:** sem uso atual, pois só surgia de item manual vendido por funcionário. O tratamento continua no código e no banco (`informar_custo_item`).
- As regras valem no banco (políticas e funções). Esconder um botão na tela não é proteção.

### Equipe (só administrador)
Nome, e-mail e perfil. Não há convite: o administrador cadastra a pessoa e define a senha inicial. No primeiro acesso, ela pode trocá-la ou mantê-la. Depois disso, **funcionário não redefine a senha esquecida nem a troca**: só o administrador, em Equipe (gatilho em `auth.users`). Administradores seguem usando "Esqueci minha senha". Quem sai é desativado, nunca excluído, para manter o histórico. Ninguém muda o próprio perfil nem desativa o próprio acesso. O administrador vê o vendedor de cada venda.

### Cadastro da empresa
O CNPJ é único: não pode haver duas empresas com o mesmo.

Nome da empresa, CNPJ, nome do responsável (opcional), e-mail, logotipo (opcional), senha e confirmação de senha.

### Dashboard
Dados do mês atual:
- Total de vendas, compras, lucro/prejuízo, despesas e saldo do mês
- Últimas 5 vendas
- Gráficos de apoio (ex.: vendas x despesas, vendas por forma de pagamento)

### Compras do período
O banco registra uma compra ao cadastrar um produto ou aumentar o estoque (tabela `compras`, gatilho em `produtos`); vendas e cancelamentos não contam. Reduzir o estoque à mão ou excluir o produto desfaz apenas o que foi lançado no mês atual. O total soma também o custo dos itens manuais vendidos. O total aparece no dashboard e no relatório completo, que também lista as compras do período (tela e PDF); ignora os filtros de venda e **não entra no lucro**, que já desconta o custo do que foi vendido.

### Produtos
Nome, número de série (opcional), foto (opcional), descrição (opcional), categoria (opcional), preço de compra, preço de venda, quantidade em estoque (mínimo 1 no cadastro) e data da compra (padrão: hoje; não pode ser futura). Na edição, a data vale para as unidades acrescentadas ou, sem acréscimo, corrige a última compra.

### Categorias
Nome e descrição.

### Despesas
Nome, descrição, valor e data.

### Vendas
Uma venda tem um ou mais itens. Dois botões definem a origem de cada item, e a mesma venda pode misturar as duas:
- **Catálogo:** seleciona um produto cadastrado e preenche os dados dele.
- **Manual:** o usuário digita todas as informações.

Campos de cada item:
- Nome, descrição, categoria (opcional), preço de compra e preço de venda
- Quantidade (padrão 1)

Campos da venda:
- Desconto em R$, sobre o total da venda
- Forma de pagamento: Pix, Dinheiro, Débito, Crédito ou Outros
- Só em Débito ou Crédito: switch "Taxa repassada ao cliente" e campo da taxa da maquininha (%)
- Data da venda (padrão: hoje)
- Nome do cliente (opcional)

O lucro da venda em R$ e em % aparece no formulário e é atualizado enquanto o usuário digita.

Vendas registradas **podem ser canceladas, nunca editadas**. Não crie tela nem função de edição de venda.

### Comprovante de venda
- Botão na listagem de vendas, com prévia e opções de compartilhar, baixar PDF e imprimir.
- Contém logotipo, dados da empresa, itens, desconto, total, forma de pagamento e cliente.
- É entregue ao cliente: **nunca mostra custo, taxa da maquininha ou lucro**. Informa que não substitui a nota fiscal.
- Vendas canceladas não têm comprovante.

### Relatórios
- **Tipos:** somente vendas, somente despesas e completo (vendas, despesas e totalizador)
- **Período:** hoje, últimos 7 dias, mês atual e personalizado. O personalizado exibe data inicial, data final e, abaixo, o botão **FILTRAR**.
- **Outros filtros:** categoria e forma de pagamento. Ambos se aplicam só às vendas.
- **Conteúdo:** quantidade de vendas, total de vendas, total de despesas, lucro/prejuízo, listagem das vendas e despesas do período e gráfico. Nos relatórios de um só tipo, mostre apenas o que se aplica a ele.
- **PDF:** o botão "Gerar PDF" baixa o relatório com o tipo, o período e os filtros da tela.

### Perfil
Dados cadastrais da empresa e troca do logotipo.

## Regras de negócio

### Cálculo da venda

```
subtotal    = soma de (precoVenda × quantidade) dos itens
totalVenda  = subtotal − desconto
custo       = soma de (precoCompra × quantidade) dos itens
valorTaxa   = totalVenda × taxa    (0 se não for Débito/Crédito ou se a taxa for repassada)
lucro       = totalVenda − custo − valorTaxa
lucro %     = lucro ÷ custo × 100  (exibir "—" se o custo for 0)
```

Exemplo: compra R$ 2.000, venda R$ 2.600, desconto R$ 100, crédito com taxa de 4%. Total R$ 2.500, taxa R$ 100, lucro R$ 400 (20%). Com a taxa repassada, lucro R$ 500 (25%).

- Arredonde `valorTaxa` para o centavo mais próximo.
- O desconto não pode ser maior que o subtotal.
- **Lucro/prejuízo do período** = soma do lucro das vendas − soma das despesas.
- **Saldo do período** (caixa) = total de vendas − compras − despesas − taxas não repassadas. Aparece no dashboard e no relatório completo, ao lado do lucro, que não muda. Some quando há filtro de categoria ou forma de pagamento.

### Estoque e histórico
- Item do catálogo baixa o estoque e não pode exceder a quantidade disponível, somando os itens repetidos do mesmo produto na venda. Item manual não altera o estoque.
- O estoque pode chegar a 0 por vendas. O produto continua cadastrado, mas indisponível para venda.
- Cada item guarda uma cópia de nome, descrição, categoria e preços; a venda guarda a taxa. Alterar o produto depois não muda vendas passadas.

### Cancelamento de venda
- Cancela a venda inteira, com confirmação, e não pode ser desfeito.
- Devolve ao estoque os itens do catálogo.
- A venda não é excluída: continua nas listagens com o status "Cancelada", mas fica fora de todos os totais, lucros e gráficos.

### Filtros do relatório
- Com filtro de categoria ou forma de pagamento ativo, o relatório mostra o lucro das vendas, sem descontar despesas, e informa isso na tela.
- No filtro de categoria, somam-se só os itens da categoria escolhida. Desconto e taxa da venda são rateados entre os itens na proporção do valor de cada um, e a soma das partes deve fechar com o total em centavos.

## Interface

- Visual limpo, agradável e intuitivo para quem não é técnico.
- **Celular é uso principal, não adaptação:** projete a partir de 360 px, sem rolagem horizontal. Tabelas viram cards em telas pequenas.
- Navegação por menu lateral no desktop e por barra inferior ou menu recolhível no celular.
- Toda tela funciona nos modos claro e escuro. Use os tokens de cor do tema, não cores fixas.
- Lucro e prejuízo se distinguem também por sinal ou ícone, não só pela cor.
- Trate os estados de carregamento, vazio e erro. Peça confirmação antes de excluir.
- Use o teclado numérico nos campos de valor e máscara em R$ e CNPJ.

## Fase 2: banco de dados

- Toda tabela de negócio tem `empresa_id`, com Row Level Security ativa: uma empresa nunca acessa dados de outra.
- Vendas e itens ficam em tabelas separadas (`vendas` e `itens_venda`).
- Registrar a venda com seus itens e baixar o estoque acontecem na mesma transação (função no PostgreSQL). O mesmo vale para cancelar e devolver o estoque.
- A recuperação de senha usa o fluxo do Supabase Auth.
- Senhas ficam só no Supabase Auth. A chave secreta (`service_role`) fica só no servidor e nunca vai para o cliente.
- Valide os dados com Zod também no servidor.
- Mudanças de esquema são feitas por migrations versionadas.
- A migration inicial **já foi aplicada** no projeto. Nunca a altere: crie outra e aplique com `npx supabase db push --linked` (use `--dry-run` antes). `supabase/estrutura.test.ts` aplica todas em um PostgreSQL em memória e testa isolamento, vendas e cancelamento.
- O cadastro de pessoas da equipe é feito no servidor, com a chave secreta, depois de conferir que quem cadastra é administrador; só então a pessoa entra em `usuarios`. Nunca use empresa ou perfil vindos de `user_metadata`, que o próprio usuário altera.
- Vendas só são gravadas por `registrar_venda` e `cancelar_venda`. O usuário não tem permissão de alterar as tabelas diretamente.
- A empresa é criada por um gatilho no cadastro do usuário, a partir de `nome_empresa`, `cnpj` e `responsavel` enviados no `signUp`.
- Imagens ficam no bucket privado `imagens`, em `{empresa_id}/arquivo`.

## Verificação

Antes de concluir uma tarefa, rode lint, checagem de tipos, testes e build. Em mudanças visuais, confira também em largura de celular e de desktop, nos modos claro e escuro.

```
npm run dev        # http://localhost:3000
npm run lint
npm run typecheck
npm test
npm run build
```

`npm run reset-banco` apaga **todos** os dados do projeto Supabase (pede confirmação). Só o usuário o executa.

## Notas de desenvolvimento

- Variáveis em `.env.local`: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` e `SUPABASE_SECRET_KEY`.
- `lib/dados/` fala com o Supabase; depois de gravar, avisa as telas, que se atualizam pelo hook `useConsulta`.
- O que exige a chave secreta fica em `lib/servidor/acoes.ts`. `src/proxy.ts` renova a sessão e protege as rotas.
- `vercel.json` agenda uma consulta diária em `/api/manter-ativo` (09:00 UTC) para o Supabase gratuito não pausar o projeto. Só roda no site publicado na Vercel.
- Os dados de teste de `lib/mocks/` não são mais usados pelas telas.
- Não leia a data atual durante a renderização: as páginas são geradas no build e a data ficaria congelada. Leia ao carregar os dados.
- O Next.js instalado pode diferir do que você conhece. Siga o `AGENTS.md`.

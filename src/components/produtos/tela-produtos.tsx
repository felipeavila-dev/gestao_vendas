"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Package, Plus } from "lucide-react";
import { useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";

import { AcoesItem } from "@/components/comum/acoes-item";
import {
  Campo,
  CampoBusca,
  CampoImagem,
  InputInteiro,
  InputMoeda,
  SelectCategoria,
} from "@/components/comum/campos";
import { Confirmacao } from "@/components/comum/confirmacao";
import { DialogoFormulario, RodapeFormulario, salvarComAviso } from "@/components/comum/dialogo-formulario";
import { Listagem } from "@/components/comum/listagem";
import { CabecalhoPagina, Carregando, EstadoErro, EstadoVazio } from "@/components/comum/pagina";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useConsulta } from "@/hooks/use-consulta";
import { excluirProduto, listarCategorias, listarProdutos, salvarProduto } from "@/lib/dados";
import { hoje } from "@/lib/datas";
import { formatarMoeda, normalizar } from "@/lib/formatos";
import { produtoEdicaoSchema, produtoSchema, type ProdutoForm } from "@/lib/validacoes";
import type { Categoria, Produto } from "@/types";
import { Miniatura } from "./miniatura";

const consultar = async () => {
  const [produtos, categorias] = await Promise.all([listarProdutos(), listarCategorias()]);
  return { produtos, categorias };
};

function Estoque({ quantidade }: { quantidade: number }) {
  return quantidade === 0 ? (
    <Badge variant="destructive">Sem estoque</Badge>
  ) : (
    <span className="whitespace-nowrap">{quantidade} un.</span>
  );
}

export function TelaProdutos() {
  const { dados, erro, tentarNovamente } = useConsulta(consultar);
  const [busca, setBusca] = useState("");
  const [categoriaId, setCategoriaId] = useState<string>();
  const [editando, setEditando] = useState<Produto | "novo">();
  const [excluindo, setExcluindo] = useState<Produto>();
  const fechar = () => setEditando(undefined);

  const nomeCategoria = (p: Produto) =>
    dados?.categorias.find((c) => c.id === p.categoriaId)?.nome ?? "Sem categoria";
  const filtrados = dados?.produtos.filter(
    (p) =>
      (!categoriaId || p.categoriaId === categoriaId) &&
      normalizar(`${p.nome} ${p.numeroSerie ?? ""} ${p.descricao ?? ""}`).includes(normalizar(busca)),
  );
  const acoes = (p: Produto) => (
    <AcoesItem nome={p.nome} aoEditar={() => setEditando(p)} aoExcluir={() => setExcluindo(p)} />
  );

  return (
    <>
      <CabecalhoPagina titulo="Produtos" descricao="Seu catálogo e o estoque disponível.">
        <Button onClick={() => setEditando("novo")}>
          <Plus /> Novo produto
        </Button>
      </CabecalhoPagina>
      {erro ? (
        <EstadoErro tentarNovamente={tentarNovamente} />
      ) : !dados || !filtrados ? (
        <Carregando />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <CampoBusca value={busca} onChange={setBusca} placeholder="Buscar por nome ou número de série" />
            <div className="sm:w-52">
              <SelectCategoria
                aria-label="Filtrar por categoria"
                categorias={dados.categorias}
                value={categoriaId}
                onChange={setCategoriaId}
                vazio="Todas as categorias"
              />
            </div>
          </div>
          {filtrados.length ? (
            <Listagem
              itens={filtrados}
              colunas={[
                {
                  titulo: "Produto",
                  celula: (p) => (
                    <div className="flex items-center gap-3">
                      <Miniatura foto={p.foto} />
                      <div>
                        <p className="font-medium">{p.nome}</p>
                        {p.numeroSerie && <p className="text-xs text-muted-foreground">Nº {p.numeroSerie}</p>}
                      </div>
                    </div>
                  ),
                },
                { titulo: "Categoria", celula: nomeCategoria },
                { titulo: "Compra", direita: true, celula: (p) => formatarMoeda(p.precoCompraCentavos ?? 0) },
                { titulo: "Venda", direita: true, celula: (p) => formatarMoeda(p.precoVendaCentavos) },
                { titulo: "Estoque", direita: true, celula: (p) => <Estoque quantidade={p.quantidade} /> },
                { titulo: "Ações", direita: true, celula: acoes },
              ]}
              cartao={(p) => (
                <>
                  <div className="flex items-start gap-3">
                    <Miniatura foto={p.foto} />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium break-words">{p.nome}</p>
                      <p className="text-xs text-muted-foreground">
                        {nomeCategoria(p)}
                        {p.numeroSerie && ` · Nº ${p.numeroSerie}`}
                      </p>
                    </div>
                    {acoes(p)}
                  </div>
                  <dl className="mt-3 grid grid-cols-3 gap-2 border-t pt-3">
                    {[
                      ["Compra", formatarMoeda(p.precoCompraCentavos ?? 0)],
                      ["Venda", formatarMoeda(p.precoVendaCentavos)],
                      ["Estoque", <Estoque key="e" quantidade={p.quantidade} />],
                    ].map(([rotulo, valor]) => (
                      <div key={rotulo as string}>
                        <dt className="text-xs text-muted-foreground">{rotulo}</dt>
                        <dd className="mt-0.5 font-medium">{valor}</dd>
                      </div>
                    ))}
                  </dl>
                </>
              )}
            />
          ) : (
            <EstadoVazio
              icone={Package}
              titulo={dados.produtos.length ? "Nenhum produto encontrado" : "Nenhum produto cadastrado"}
              descricao={dados.produtos.length ? "Tente outra busca ou categoria." : "Cadastre o primeiro para vender pelo catálogo."}
            />
          )}
        </div>
      )}
      <DialogoFormulario
        aberto={Boolean(editando)}
        aoFechar={fechar}
        titulo={editando === "novo" ? "Novo produto" : "Editar produto"}
      >
        <FormularioProduto
          produto={editando === "novo" ? undefined : editando}
          categorias={dados?.categorias ?? []}
          aoFechar={fechar}
        />
      </DialogoFormulario>
      <Confirmacao
        aberto={Boolean(excluindo)}
        aoFechar={() => setExcluindo(undefined)}
        titulo={`Excluir ${excluindo?.nome ?? "produto"}?`}
        descricao="O produto sairá do catálogo. As vendas já registradas não mudam."
        acao="Excluir"
        sucesso="Produto excluído"
        aoConfirmar={() => excluirProduto(excluindo!.id)}
      />
    </>
  );
}

function FormularioProduto({
  produto,
  categorias,
  aoFechar,
}: {
  produto?: Produto;
  categorias: Categoria[];
  aoFechar: () => void;
}) {
  const { register, control, handleSubmit, setValue, formState } = useForm<ProdutoForm>({
    resolver: zodResolver(produto ? produtoEdicaoSchema : produtoSchema),
    defaultValues: {
      nome: produto?.nome ?? "",
      numeroSerie: produto?.numeroSerie ?? "",
      descricao: produto?.descricao ?? "",
      foto: produto?.foto,
      categoriaId: produto?.categoriaId,
      precoCompraCentavos: produto?.precoCompraCentavos ?? undefined,
      precoVendaCentavos: produto?.precoVendaCentavos,
      quantidade: produto?.quantidade ?? 1,
      dataCompra: produto?.dataCompra ?? hoje(),
    },
  });
  const { errors, isSubmitting } = formState;
  // Depois que a pessoa escolhe a data, o estoque não a altera mais.
  const dataEscolhida = useRef(false);

  const enviar = (d: ProdutoForm) =>
    salvarComAviso(
      () =>
        salvarProduto(
          { ...d, numeroSerie: d.numeroSerie || undefined, descricao: d.descricao || undefined },
          produto?.id,
        ),
      "Produto salvo",
      aoFechar,
    );

  return (
    <form noValidate className="space-y-4" onSubmit={handleSubmit(enviar)}>
      <Controller
        control={control}
        name="foto"
        render={({ field }) => (
          <CampoImagem rotulo="Foto do produto" value={field.value} onChange={field.onChange} />
        )}
      />
      <Campo rotulo="Nome" erro={errors.nome?.message}>
        {(a) => <Input {...a} {...register("nome")} />}
      </Campo>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo rotulo="Número de série" opcional>
          {(a) => <Input {...a} {...register("numeroSerie")} />}
        </Campo>
        <Campo rotulo="Categoria" opcional>
          {(a) => (
            <Controller
              control={control}
              name="categoriaId"
              render={({ field }) => (
                <SelectCategoria {...a} categorias={categorias} value={field.value} onChange={field.onChange} />
              )}
            />
          )}
        </Campo>
      </div>
      <Campo rotulo="Descrição" opcional>
        {(a) => <Textarea {...a} {...register("descricao")} />}
      </Campo>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Campo rotulo="Preço de compra" erro={errors.precoCompraCentavos?.message}>
          {(a) => (
            <Controller
              control={control}
              name="precoCompraCentavos"
              render={({ field }) => <InputMoeda {...a} {...field} />}
            />
          )}
        </Campo>
        <Campo rotulo="Preço de venda" erro={errors.precoVendaCentavos?.message}>
          {(a) => (
            <Controller
              control={control}
              name="precoVendaCentavos"
              render={({ field }) => <InputMoeda {...a} {...field} />}
            />
          )}
        </Campo>
        <Campo rotulo="Estoque" erro={errors.quantidade?.message}>
          {(a) => (
            <Controller
              control={control}
              name="quantidade"
              render={({ field }) => (
                <InputInteiro
                  {...a}
                  {...field}
                  onChange={(q) => {
                    field.onChange(q);
                    // Estoque novo é uma compra nova: sugere hoje, sem desfazer a data digitada.
                    if (produto && !dataEscolhida.current) {
                      const entrada = (q ?? 0) > produto.quantidade;
                      setValue("dataCompra", entrada ? hoje() : (produto.dataCompra ?? hoje()));
                    }
                  }}
                />
              )}
            />
          )}
        </Campo>
      </div>
      <Campo
        rotulo="Data da compra"
        erro={errors.dataCompra?.message}
        ajuda={
          produto
            ? "Ao aumentar o estoque, é a data das unidades novas. Sem aumentar, corrige a última compra."
            : "Define em qual mês a compra aparece."
        }
      >
        {(a) => <Input {...a} type="date" {...register("dataCompra", { onChange: () => (dataEscolhida.current = true) })} />}
      </Campo>
      <RodapeFormulario enviando={isSubmitting} aoFechar={aoFechar} />
    </form>
  );
}

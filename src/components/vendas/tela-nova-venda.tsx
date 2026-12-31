"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { BookOpen, PencilLine, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  Controller,
  useFieldArray,
  useForm,
  useWatch,
  type Control,
  type DeepPartial,
  type UseFormRegister,
} from "react-hook-form";
import { toast } from "sonner";

import { Campo, InputDecimal, InputInteiro, InputMoeda, SelectCategoria } from "@/components/comum/campos";
import { CabecalhoPagina, Carregando, EstadoErro } from "@/components/comum/pagina";
import { useSessao } from "@/components/layout/sessao";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useConsulta } from "@/hooks/use-consulta";
import {
  calcularVenda,
  descontoMaximoFuncionario,
  LIMITE_DESCONTO_FUNCIONARIO,
  usaMaquininha,
} from "@/lib/calculos/venda";
import { listarCategorias, listarProdutos, mensagemDeErro, registrarVenda } from "@/lib/dados";
import { hoje } from "@/lib/datas";
import { FORMAS_PAGAMENTO, formatarMoeda } from "@/lib/formatos";
import { criarVendaSchema, type VendaForm } from "@/lib/validacoes";
import type { Categoria, Produto } from "@/types";
import { ResumoValores } from "./lista-vendas";
import { SeletorCatalogo } from "./seletor-catalogo";

const consultar = async () => {
  const [produtos, categorias] = await Promise.all([listarProdutos(), listarCategorias()]);
  return { produtos, categorias };
};

/** Trata campos ainda vazios como zero para mostrar o lucro durante a digitação. */
function calcularParcial(v: DeepPartial<VendaForm>) {
  return calcularVenda({
    itens: (v.itens ?? []).map((i) => ({
      precoCompraCentavos: i?.precoCompraCentavos ?? 0,
      precoVendaCentavos: i?.precoVendaCentavos ?? 0,
      quantidade: i?.quantidade ?? 0,
    })),
    descontoCentavos: v.descontoCentavos ?? 0,
    formaPagamento: v.formaPagamento ?? "outros",
    taxaRepassada: v.taxaRepassada ?? false,
    taxaCentesimos: v.taxaCentesimos ?? 0,
  });
}

export function TelaNovaVenda() {
  const { dados, erro, tentarNovamente } = useConsulta(consultar);
  return (
    <>
      <CabecalhoPagina titulo="Nova venda" />
      {erro ? (
        <EstadoErro tentarNovamente={tentarNovamente} />
      ) : dados ? (
        <FormularioVenda {...dados} />
      ) : (
        <Carregando />
      )}
    </>
  );
}

function FormularioVenda({ produtos, categorias }: { produtos: Produto[]; categorias: Categoria[] }) {
  const router = useRouter();
  const { administrador } = useSessao();
  const [catalogoAberto, setCatalogoAberto] = useState(false);
  const { register, control, handleSubmit, getValues, setValue, formState } = useForm<VendaForm>({
    resolver: zodResolver(criarVendaSchema(administrador)),
    defaultValues: { itens: [], taxaRepassada: false, data: hoje(), cliente: "" },
  });
  const { fields, append, remove } = useFieldArray({ control, name: "itens" });
  const valores = useWatch({ control });
  const { errors, isSubmitting } = formState;
  const naMaquininha = valores.formaPagamento ? usaMaquininha(valores.formaPagamento) : false;

  function adicionarDoCatalogo(p: Produto) {
    setCatalogoAberto(false);
    const itens = getValues("itens");
    const indice = itens.findIndex((i) => i.produtoId === p.id);
    if (indice >= 0) {
      const atual = itens[indice].quantidade ?? 0;
      if (atual >= p.quantidade) {
        toast.error(`${p.nome}: há ${p.quantidade} em estoque.`);
        return;
      }
      setValue(`itens.${indice}.quantidade`, atual + 1, { shouldValidate: true });
      toast.success("Quantidade aumentada");
      return;
    }
    append({
      origem: "catalogo",
      produtoId: p.id,
      estoqueDisponivel: p.quantidade,
      nome: p.nome,
      descricao: p.descricao ?? "",
      categoriaId: p.categoriaId,
      precoCompraCentavos: p.precoCompraCentavos,
      precoVendaCentavos: p.precoVendaCentavos,
      quantidade: 1,
    });
  }

  function adicionarManual() {
    // Os preços começam vazios; o schema exige o preenchimento antes de enviar.
    append({ origem: "manual", nome: "", descricao: "", quantidade: 1 } as VendaForm["itens"][number]);
  }

  async function enviar(d: VendaForm) {
    const comTaxa = usaMaquininha(d.formaPagamento);
    try {
      await registrarVenda({
        itens: d.itens.map((i) => ({
          origem: i.origem,
          produtoId: i.produtoId,
          nome: i.nome,
          descricao: i.descricao,
          categoriaId: i.categoriaId,
          precoCompraCentavos: i.precoCompraCentavos ?? null,
          precoVendaCentavos: i.precoVendaCentavos,
          quantidade: i.quantidade,
        })),
        descontoCentavos: d.descontoCentavos ?? 0,
        formaPagamento: d.formaPagamento,
        taxaRepassada: comTaxa && d.taxaRepassada,
        taxaCentesimos: comTaxa && !d.taxaRepassada ? (d.taxaCentesimos ?? 0) : 0,
        data: d.data,
        cliente: d.cliente || undefined,
      });
      toast.success("Venda registrada");
      router.push("/vendas");
    } catch (erro) {
      toast.error(mensagemDeErro(erro));
    }
  }

  const erroItens = errors.itens?.root?.message ?? errors.itens?.message;

  return (
    <form
      noValidate
      onSubmit={handleSubmit(enviar)}
      className="grid items-start gap-5 lg:grid-cols-[1fr_20rem]"
    >
      <div className="min-w-0 space-y-5">
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Itens da venda</h2>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className={administrador ? "grid grid-cols-2 gap-3" : "grid gap-3"}>
              <Button
                type="button"
                variant="outline"
                className="h-12 md:h-12"
                onClick={() => setCatalogoAberto(true)}
              >
                <BookOpen /> Catálogo
              </Button>
              {administrador && (
                <Button type="button" variant="outline" className="h-12 md:h-12" onClick={adicionarManual}>
                  <PencilLine /> Manual
                </Button>
              )}
            </div>
            {!fields.length && (
              <p className="py-3 text-center text-muted-foreground">
                {administrador
                  ? "Escolha um produto do catálogo ou preencha um item manualmente."
                  : "Escolha um produto do catálogo."}
              </p>
            )}
            {erroItens && (
              <p role="alert" className="text-center text-destructive">
                {erroItens}
              </p>
            )}
            {fields.map((campo, i) => (
              <ItemFormulario
                key={campo.id}
                indice={i}
                item={campo}
                administrador={administrador}
                control={control}
                register={register}
                erros={errors.itens?.[i]}
                categorias={categorias}
                aoRemover={() => remove(i)}
              />
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Pagamento</h2>
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Campo rotulo="Forma de pagamento" erro={errors.formaPagamento?.message}>
              {(a) => (
                <Controller
                  control={control}
                  name="formaPagamento"
                  render={({ field }) => (
                    <Select value={field.value ?? ""} onValueChange={field.onChange}>
                      <SelectTrigger className="w-full" ref={field.ref} {...a}>
                        <SelectValue placeholder="Escolha" />
                      </SelectTrigger>
                      <SelectContent>
                        {FORMAS_PAGAMENTO.map((f) => (
                          <SelectItem key={f.valor} value={f.valor}>
                            {f.rotulo}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              )}
            </Campo>
            <Campo
              rotulo="Desconto"
              opcional
              erro={errors.descontoCentavos?.message}
              ajuda={
                administrador
                  ? undefined
                  : `Máximo de ${LIMITE_DESCONTO_FUNCIONARIO}%: ${formatarMoeda(descontoMaximoFuncionario(calcularParcial(valores).subtotal))}`
              }
            >
              {(a) => (
                <Controller
                  control={control}
                  name="descontoCentavos"
                  render={({ field }) => <InputMoeda {...a} {...field} />}
                />
              )}
            </Campo>
            {naMaquininha && (
              <>
                <div className="flex items-center justify-between gap-3 rounded-lg border p-3">
                  <Label htmlFor="taxa-repassada" className="leading-snug">
                    Taxa repassada ao cliente
                  </Label>
                  <Controller
                    control={control}
                    name="taxaRepassada"
                    render={({ field }) => (
                      <Switch id="taxa-repassada" checked={field.value} onCheckedChange={field.onChange} />
                    )}
                  />
                </div>
                <Campo
                  rotulo="Taxa da maquininha"
                  erro={errors.taxaCentesimos?.message}
                  ajuda={
                    valores.taxaRepassada ? "O cliente paga a taxa, então ela não reduz o lucro." : undefined
                  }
                >
                  {(a) => (
                    <Controller
                      control={control}
                      name="taxaCentesimos"
                      render={({ field }) => (
                        <InputDecimal
                          {...a}
                          {...field}
                          sufixo="%"
                          readOnly={valores.taxaRepassada}
                          className={valores.taxaRepassada ? "bg-muted" : undefined}
                          value={valores.taxaRepassada ? 0 : field.value}
                        />
                      )}
                    />
                  )}
                </Campo>
              </>
            )}
            <Campo rotulo="Data da venda" erro={errors.data?.message}>
              {(a) => <Input {...a} type="date" {...register("data")} />}
            </Campo>
            <Campo rotulo="Nome do cliente" opcional>
              {(a) => <Input {...a} autoComplete="off" {...register("cliente")} />}
            </Campo>
          </CardContent>
        </Card>
      </div>

      <Card className="lg:sticky lg:top-8">
        <CardHeader>
          <CardTitle>
            <h2>Resumo</h2>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <ResumoValores
            valores={calcularParcial(valores)}
            mostrarLucro={administrador}
            rotuloTaxa={naMaquininha ? "Taxa da maquininha" : undefined}
          />
          <Button type="submit" className="h-11 w-full md:h-11" disabled={isSubmitting}>
            {isSubmitting ? "Registrando…" : "Registrar venda"}
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            {administrador
              ? "Depois de registrada, a venda pode ser cancelada, mas não editada."
              : "Depois de registrada, só um administrador pode cancelar a venda."}
          </p>
        </CardContent>
      </Card>

      <SeletorCatalogo
        aberto={catalogoAberto}
        aoFechar={() => setCatalogoAberto(false)}
        produtos={produtos}
        aoEscolher={adicionarDoCatalogo}
      />
    </form>
  );
}

type ErrosItem = Partial<Record<keyof VendaForm["itens"][number], { message?: string }>>;

function ItemFormulario({
  indice,
  item,
  administrador,
  control,
  register,
  erros,
  categorias,
  aoRemover,
}: {
  indice: number;
  item: VendaForm["itens"][number];
  administrador: boolean;
  control: Control<VendaForm>;
  register: UseFormRegister<VendaForm>;
  erros?: ErrosItem;
  categorias: Categoria[];
  aoRemover: () => void;
}) {
  const manual = item.origem === "manual";
  // O funcionário vende os itens do catálogo pelo preço cadastrado.
  const precoFixo = !administrador && !manual;
  const base = `itens.${indice}` as const;
  const categoria = categorias.find((c) => c.id === item.categoriaId)?.nome;
  return (
    <fieldset className="space-y-4 rounded-lg border p-3.5">
      <legend className="sr-only">Item {indice + 1}</legend>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          {manual ? (
            <Badge variant="secondary">Item manual</Badge>
          ) : (
            <>
              <p className="font-medium break-words">{item.nome}</p>
              <p className="text-xs text-muted-foreground">
                {[categoria, item.descricao, `${item.estoqueDisponivel} em estoque`]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </>
          )}
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={`Remover item ${indice + 1}`}
          onClick={aoRemover}
        >
          <Trash2 />
        </Button>
      </div>
      {manual && (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo rotulo="Nome" erro={erros?.nome?.message}>
              {(a) => <Input {...a} {...register(`${base}.nome`)} />}
            </Campo>
            <Campo rotulo="Categoria" opcional>
              {(a) => (
                <Controller
                  control={control}
                  name={`${base}.categoriaId`}
                  render={({ field }) => (
                    <SelectCategoria
                      {...a}
                      categorias={categorias}
                      value={field.value}
                      onChange={field.onChange}
                    />
                  )}
                />
              )}
            </Campo>
          </div>
          <Campo rotulo="Descrição" erro={erros?.descricao?.message}>
            {(a) => <Textarea {...a} {...register(`${base}.descricao`)} />}
          </Campo>
        </>
      )}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {administrador && (
          <Campo rotulo="Preço de compra" erro={erros?.precoCompraCentavos?.message}>
            {(a) => (
              <Controller
                control={control}
                name={`${base}.precoCompraCentavos`}
                render={({ field }) => <InputMoeda {...a} {...field} />}
              />
            )}
          </Campo>
        )}
        <Campo rotulo="Preço de venda" erro={erros?.precoVendaCentavos?.message}>
          {(a) => (
            <Controller
              control={control}
              name={`${base}.precoVendaCentavos`}
              render={({ field }) => (
                <InputMoeda
                  {...a}
                  {...field}
                  readOnly={precoFixo}
                  className={precoFixo ? "bg-muted" : undefined}
                />
              )}
            />
          )}
        </Campo>
        <Campo rotulo="Quantidade" erro={erros?.quantidade?.message}>
          {(a) => (
            <Controller
              control={control}
              name={`${base}.quantidade`}
              render={({ field }) => <InputInteiro {...a} {...field} />}
            />
          )}
        </Campo>
      </div>
    </fieldset>
  );
}

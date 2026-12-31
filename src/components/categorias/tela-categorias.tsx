"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Tags } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { AcoesItem } from "@/components/comum/acoes-item";
import { Campo } from "@/components/comum/campos";
import { Confirmacao } from "@/components/comum/confirmacao";
import { DialogoFormulario, RodapeFormulario, salvarComAviso } from "@/components/comum/dialogo-formulario";
import { Listagem } from "@/components/comum/listagem";
import { CabecalhoPagina, Carregando, EstadoErro, EstadoVazio } from "@/components/comum/pagina";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useConsulta } from "@/hooks/use-consulta";
import { excluirCategoria, listarCategorias, salvarCategoria } from "@/lib/dados";
import { categoriaSchema, type CategoriaForm } from "@/lib/validacoes";
import type { Categoria } from "@/types";

export function TelaCategorias() {
  const { dados, erro, tentarNovamente } = useConsulta(listarCategorias);
  const [editando, setEditando] = useState<Categoria | "nova">();
  const [excluindo, setExcluindo] = useState<Categoria>();
  const fechar = () => setEditando(undefined);
  const acoes = (c: Categoria) => (
    <AcoesItem nome={c.nome} aoEditar={() => setEditando(c)} aoExcluir={() => setExcluindo(c)} />
  );

  return (
    <>
      <CabecalhoPagina titulo="Categorias" descricao="Organize produtos e filtre os relatórios.">
        <Button onClick={() => setEditando("nova")}>
          <Plus /> Nova categoria
        </Button>
      </CabecalhoPagina>
      {erro ? (
        <EstadoErro tentarNovamente={tentarNovamente} />
      ) : !dados ? (
        <Carregando />
      ) : !dados.length ? (
        <EstadoVazio icone={Tags} titulo="Nenhuma categoria" descricao="Crie a primeira para organizar seus produtos." />
      ) : (
        <Listagem
          itens={dados}
          colunas={[
            { titulo: "Nome", celula: (c) => <span className="font-medium">{c.nome}</span> },
            { titulo: "Descrição", celula: (c) => <span className="text-muted-foreground">{c.descricao}</span> },
            { titulo: "Ações", direita: true, celula: acoes },
          ]}
          cartao={(c) => (
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-medium break-words">{c.nome}</p>
                <p className="text-muted-foreground break-words">{c.descricao}</p>
              </div>
              {acoes(c)}
            </div>
          )}
        />
      )}
      <DialogoFormulario
        aberto={Boolean(editando)}
        aoFechar={fechar}
        titulo={editando === "nova" ? "Nova categoria" : "Editar categoria"}
      >
        <FormularioCategoria categoria={editando === "nova" ? undefined : editando} aoFechar={fechar} />
      </DialogoFormulario>
      <Confirmacao
        aberto={Boolean(excluindo)}
        aoFechar={() => setExcluindo(undefined)}
        titulo={`Excluir ${excluindo?.nome ?? "categoria"}?`}
        descricao="Os produtos desta categoria ficarão sem categoria. As vendas já registradas não mudam."
        acao="Excluir"
        sucesso="Categoria excluída"
        aoConfirmar={() => excluirCategoria(excluindo!.id)}
      />
    </>
  );
}

function FormularioCategoria({ categoria, aoFechar }: { categoria?: Categoria; aoFechar: () => void }) {
  const { register, handleSubmit, formState } = useForm<CategoriaForm>({
    resolver: zodResolver(categoriaSchema),
    defaultValues: { nome: categoria?.nome ?? "", descricao: categoria?.descricao ?? "" },
  });
  const { errors, isSubmitting } = formState;
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={handleSubmit((d) =>
        salvarComAviso(() => salvarCategoria(d, categoria?.id), "Categoria salva", aoFechar),
      )}
    >
      <Campo rotulo="Nome" erro={errors.nome?.message}>
        {(a) => <Input {...a} {...register("nome")} />}
      </Campo>
      <Campo rotulo="Descrição" erro={errors.descricao?.message}>
        {(a) => <Textarea {...a} {...register("descricao")} />}
      </Campo>
      <RodapeFormulario enviando={isSubmitting} aoFechar={aoFechar} />
    </form>
  );
}

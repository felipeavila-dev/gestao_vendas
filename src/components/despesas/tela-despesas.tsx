"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Receipt } from "lucide-react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";

import { AcoesItem } from "@/components/comum/acoes-item";
import { Campo, CampoBusca, InputMoeda } from "@/components/comum/campos";
import { Confirmacao } from "@/components/comum/confirmacao";
import { DialogoFormulario, RodapeFormulario, salvarComAviso } from "@/components/comum/dialogo-formulario";
import { CabecalhoPagina, Carregando, EstadoErro, EstadoVazio } from "@/components/comum/pagina";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useConsulta } from "@/hooks/use-consulta";
import { excluirDespesa, listarDespesas, salvarDespesa } from "@/lib/dados";
import { hoje } from "@/lib/datas";
import { normalizar } from "@/lib/formatos";
import { despesaSchema, type DespesaForm } from "@/lib/validacoes";
import type { Despesa } from "@/types";
import { ListaDespesas } from "./lista-despesas";

export function TelaDespesas() {
  const { dados, erro, tentarNovamente } = useConsulta(listarDespesas);
  const [busca, setBusca] = useState("");
  const [editando, setEditando] = useState<Despesa | "nova">();
  const [excluindo, setExcluindo] = useState<Despesa>();
  const fechar = () => setEditando(undefined);
  const filtradas = dados?.filter((d) => normalizar(`${d.nome} ${d.descricao}`).includes(normalizar(busca)));

  return (
    <>
      <CabecalhoPagina titulo="Despesas" descricao="Registre os gastos da empresa.">
        <Button onClick={() => setEditando("nova")}>
          <Plus /> Nova despesa
        </Button>
      </CabecalhoPagina>
      {erro ? (
        <EstadoErro tentarNovamente={tentarNovamente} />
      ) : !dados || !filtradas ? (
        <Carregando />
      ) : (
        <div className="space-y-4">
          <CampoBusca value={busca} onChange={setBusca} placeholder="Buscar despesa" />
          {filtradas.length ? (
            <ListaDespesas
              despesas={filtradas}
              acoes={(d) => (
                <AcoesItem nome={d.nome} aoEditar={() => setEditando(d)} aoExcluir={() => setExcluindo(d)} />
              )}
            />
          ) : (
            <EstadoVazio
              icone={Receipt}
              titulo={busca ? "Nenhuma despesa encontrada" : "Nenhuma despesa registrada"}
            />
          )}
        </div>
      )}
      <DialogoFormulario
        aberto={Boolean(editando)}
        aoFechar={fechar}
        titulo={editando === "nova" ? "Nova despesa" : "Editar despesa"}
      >
        <FormularioDespesa despesa={editando === "nova" ? undefined : editando} aoFechar={fechar} />
      </DialogoFormulario>
      <Confirmacao
        aberto={Boolean(excluindo)}
        aoFechar={() => setExcluindo(undefined)}
        titulo={`Excluir ${excluindo?.nome ?? "despesa"}?`}
        descricao="Ela sairá dos relatórios e do cálculo de lucro. Não é possível desfazer."
        acao="Excluir"
        sucesso="Despesa excluída"
        aoConfirmar={() => excluirDespesa(excluindo!.id)}
      />
    </>
  );
}

function FormularioDespesa({ despesa, aoFechar }: { despesa?: Despesa; aoFechar: () => void }) {
  const { register, control, handleSubmit, formState } = useForm<DespesaForm>({
    resolver: zodResolver(despesaSchema),
    defaultValues: {
      nome: despesa?.nome ?? "",
      descricao: despesa?.descricao ?? "",
      valorCentavos: despesa?.valorCentavos,
      data: despesa?.data ?? hoje(),
    },
  });
  const { errors, isSubmitting } = formState;
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={handleSubmit((d) =>
        salvarComAviso(() => salvarDespesa(d, despesa?.id), "Despesa salva", aoFechar),
      )}
    >
      <Campo rotulo="Nome" erro={errors.nome?.message}>
        {(a) => <Input {...a} {...register("nome")} />}
      </Campo>
      <Campo rotulo="Descrição" erro={errors.descricao?.message}>
        {(a) => <Textarea {...a} {...register("descricao")} />}
      </Campo>
      <div className="grid grid-cols-2 gap-3">
        <Campo rotulo="Valor" erro={errors.valorCentavos?.message}>
          {(a) => (
            <Controller
              control={control}
              name="valorCentavos"
              render={({ field }) => <InputMoeda {...a} {...field} />}
            />
          )}
        </Campo>
        <Campo rotulo="Data" erro={errors.data?.message}>
          {(a) => <Input {...a} type="date" {...register("data")} />}
        </Campo>
      </div>
      <RodapeFormulario enviando={isSubmitting} aoFechar={aoFechar} />
    </form>
  );
}

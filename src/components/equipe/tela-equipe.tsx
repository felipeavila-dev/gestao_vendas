"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { KeyRound, Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { Controller, useForm, type Resolver } from "react-hook-form";

import { CamposNovaSenha } from "@/components/auth/campos-senha";
import { Campo } from "@/components/comum/campos";
import { DialogoFormulario, RodapeFormulario, salvarComAviso } from "@/components/comum/dialogo-formulario";
import { Listagem } from "@/components/comum/listagem";
import { CabecalhoPagina, Carregando, EstadoErro } from "@/components/comum/pagina";
import { useSessao } from "@/components/layout/sessao";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useConsulta } from "@/hooks/use-consulta";
import { alterarSenhaFuncionario, alterarUsuario, cadastrarUsuario, listarUsuarios } from "@/lib/dados";
import { rotuloPerfil } from "@/lib/formatos";
import {
  novaPessoaSchema,
  pessoaSchema,
  senhaFuncionarioSchema,
  type NovaPessoaForm,
  type RedefinirSenhaForm,
} from "@/lib/validacoes";
import type { Usuario } from "@/types";

const Situacao = ({ ativo }: { ativo: boolean }) => (
  <Badge variant={ativo ? "outline" : "secondary"}>{ativo ? "Ativo" : "Desativado"}</Badge>
);

export function TelaEquipe() {
  const { usuario } = useSessao();
  const { dados, erro, tentarNovamente } = useConsulta(listarUsuarios);
  const [editando, setEditando] = useState<Usuario | "nova">();
  const fechar = () => setEditando(undefined);
  const nome = (u: Usuario) => (
    <>
      <p className="font-medium break-words">
        {u.nome}
        {u.id === usuario.id && <span className="font-normal text-muted-foreground"> (você)</span>}
      </p>
      <p className="text-xs break-all text-muted-foreground">{u.email}</p>
    </>
  );
  const editar = (u: Usuario) => (
    <Button variant="ghost" size="icon-sm" aria-label={`Editar ${u.nome}`} onClick={() => setEditando(u)}>
      <Pencil />
    </Button>
  );

  return (
    <>
      <CabecalhoPagina titulo="Equipe" descricao="Quem pode acessar o sistema e com qual perfil.">
        <Button onClick={() => setEditando("nova")}>
          <Plus /> Nova pessoa
        </Button>
      </CabecalhoPagina>
      {erro ? (
        <EstadoErro tentarNovamente={tentarNovamente} />
      ) : !dados ? (
        <Carregando />
      ) : (
        <Listagem
          itens={dados}
          colunas={[
            { titulo: "Nome", celula: nome },
            { titulo: "Perfil", celula: (u) => rotuloPerfil(u.perfil) },
            { titulo: "Acesso", celula: (u) => <Situacao ativo={u.ativo} /> },
            { titulo: "Ações", direita: true, celula: editar },
          ]}
          cartao={(u) => (
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                {nome(u)}
                <div className="mt-2 flex items-center gap-2">
                  {rotuloPerfil(u.perfil)} <Situacao ativo={u.ativo} />
                </div>
              </div>
              {editar(u)}
            </div>
          )}
        />
      )}
      <DialogoFormulario
        aberto={Boolean(editando)}
        aoFechar={fechar}
        titulo={editando === "nova" ? "Nova pessoa" : "Editar pessoa"}
      >
        <FormularioPessoa
          pessoa={editando === "nova" ? undefined : editando}
          propria={editando !== "nova" && editando?.id === usuario.id}
          aoFechar={fechar}
        />
        {editando && editando !== "nova" && editando.perfil === "funcionario" && (
          <SenhaDoFuncionario key={editando.id} id={editando.id} aoFechar={fechar} />
        )}
      </DialogoFormulario>
    </>
  );
}

function FormularioPessoa({
  pessoa,
  propria,
  aoFechar,
}: {
  pessoa?: Usuario;
  propria: boolean;
  aoFechar: () => void;
}) {
  const { register, control, handleSubmit, formState } = useForm<NovaPessoaForm>({
    // A senha só existe no cadastro; na edição, o schema a ignora.
    resolver: zodResolver(pessoa ? pessoaSchema : novaPessoaSchema) as unknown as Resolver<NovaPessoaForm>,
    defaultValues: {
      nome: pessoa?.nome ?? "",
      email: pessoa?.email ?? "",
      perfil: pessoa?.perfil ?? "funcionario",
      ativo: pessoa?.ativo ?? true,
      senha: "",
      confirmacao: "",
    },
  });
  const { errors, isSubmitting } = formState;

  const enviar = (d: NovaPessoaForm) =>
    salvarComAviso(
      () => (pessoa ? alterarUsuario(pessoa.id, d) : cadastrarUsuario(d)),
      pessoa ? "Pessoa atualizada" : "Pessoa cadastrada",
      aoFechar,
    );

  return (
    <form noValidate className="space-y-4" onSubmit={handleSubmit(enviar)}>
      <Campo rotulo="Nome" erro={errors.nome?.message}>
        {(a) => <Input {...a} autoComplete="off" {...register("nome")} />}
      </Campo>
      <Campo
        rotulo="E-mail"
        erro={errors.email?.message}
        ajuda={
          pessoa
            ? "O e-mail de acesso não pode ser alterado."
            : "Será o login da pessoa."
        }
      >
        {(a) => (
          <Input
            {...a}
            type="email"
            autoComplete="off"
            readOnly={Boolean(pessoa)}
            className={pessoa ? "bg-muted" : undefined}
            {...register("email")}
          />
        )}
      </Campo>
      <Campo
        rotulo="Perfil"
        erro={errors.perfil?.message}
        ajuda={
          propria
            ? "Você não pode mudar o próprio perfil."
            : "Administrador faz tudo. Funcionário registra vendas e vê apenas as próprias vendas e relatórios."
        }
      >
        {(a) => (
          <Controller
            control={control}
            name="perfil"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange} disabled={propria}>
                <SelectTrigger className="w-full" ref={field.ref} {...a}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="funcionario">Funcionário</SelectItem>
                  <SelectItem value="administrador">Administrador</SelectItem>
                </SelectContent>
              </Select>
            )}
          />
        )}
      </Campo>
      {!pessoa && (
        <>
          <CamposNovaSenha
            erroSenha={errors.senha?.message}
            erroConfirmacao={errors.confirmacao?.message}
            senha={register("senha")}
            confirmacao={register("confirmacao")}
          />
          <p className="text-xs text-muted-foreground">
            Informe esta senha à pessoa. No primeiro acesso, ela poderá trocá-la.
          </p>
        </>
      )}
      {pessoa && !propria && (
        <div className="flex items-center justify-between gap-3 rounded-lg border p-3">
          <div>
            <Label htmlFor="acesso-ativo">Acesso ativo</Label>
            <p className="mt-1 text-xs text-muted-foreground">
              Desative quando a pessoa sair. As vendas dela continuam registradas.
            </p>
          </div>
          <Controller
            control={control}
            name="ativo"
            render={({ field }) => (
              <Switch id="acesso-ativo" checked={field.value} onCheckedChange={field.onChange} />
            )}
          />
        </div>
      )}
      <RodapeFormulario enviando={isSubmitting} aoFechar={aoFechar} />
    </form>
  );
}

function SenhaDoFuncionario({ id, aoFechar }: { id: string; aoFechar: () => void }) {
  const [aberto, setAberto] = useState(false);
  const { register, handleSubmit, formState } = useForm<RedefinirSenhaForm>({
    resolver: zodResolver(senhaFuncionarioSchema),
    defaultValues: { senha: "", confirmacao: "" },
  });
  const { errors, isSubmitting } = formState;

  if (!aberto) {
    return (
      <Button type="button" variant="outline" className="w-full" onClick={() => setAberto(true)}>
        <KeyRound /> Alterar senha
      </Button>
    );
  }
  return (
    <form
      noValidate
      className="space-y-4 border-t pt-4"
      onSubmit={handleSubmit((d) =>
        salvarComAviso(() => alterarSenhaFuncionario(id, d), "Senha alterada", aoFechar),
      )}
    >
      <CamposNovaSenha
        erroSenha={errors.senha?.message}
        erroConfirmacao={errors.confirmacao?.message}
        senha={register("senha")}
        confirmacao={register("confirmacao")}
      />
      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {isSubmitting ? "Salvando…" : "Salvar nova senha"}
      </Button>
    </form>
  );
}

"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { MailCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";

import { CamposNovaSenha } from "@/components/auth/campos-senha";
import { Campo, CampoImagem } from "@/components/comum/campos";
import { Carregando, EstadoErro } from "@/components/comum/pagina";
import { paginaInicial } from "@/components/layout/sessao";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useConsulta } from "@/hooks/use-consulta";
import {
  cadastrarEmpresa,
  concluirPrimeiroAcesso,
  entrar,
  enviarRecuperacaoSenha,
  mensagemDeErro,
  obterUsuarioAtual,
  redefinirSenha,
  trocarSenhaInicial,
} from "@/lib/dados";
import { formatarCnpj } from "@/lib/formatos";
import {
  cadastroSchema,
  loginSchema,
  recuperarSenhaSchema,
  redefinirSenhaSchema,
  type CadastroForm,
  type LoginForm,
  type RecuperarSenhaForm,
  type RedefinirSenhaForm,
} from "@/lib/validacoes";

function CartaoAcesso({
  titulo,
  descricao,
  children,
}: {
  titulo: string;
  descricao: string;
  children: React.ReactNode;
}) {
  return (
    <Card className="[--card-spacing:--spacing(6)]">
      <CardContent className="space-y-5">
        <div>
          <h1 className="text-xl font-semibold">{titulo}</h1>
          <p className="mt-1 text-muted-foreground">{descricao}</p>
        </div>
        {children}
      </CardContent>
    </Card>
  );
}

const classeLink = "font-medium text-primary underline-offset-4 hover:underline";

export function FormularioLogin() {
  const router = useRouter();
  const { register, handleSubmit, formState } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", senha: "" },
  });
  const { errors, isSubmitting } = formState;

  async function enviar({ email, senha }: LoginForm) {
    try {
      const usuario = await entrar(email, senha);
      router.push(paginaInicial(usuario.perfil));
    } catch (erro) {
      toast.error(mensagemDeErro(erro));
    }
  }

  return (
    <CartaoAcesso titulo="Entrar" descricao="Acesse a conta da sua empresa.">
      <form method="post" onSubmit={handleSubmit(enviar)} className="space-y-4" noValidate>
        <Campo rotulo="E-mail" erro={errors.email?.message}>
          {(a) => <Input {...a} type="email" autoComplete="email" {...register("email")} />}
        </Campo>
        <Campo rotulo="Senha" erro={errors.senha?.message}>
          {(a) => <Input {...a} type="password" autoComplete="current-password" {...register("senha")} />}
        </Campo>
        <div className="text-right text-sm">
          <Link href="/recuperar-senha" className={classeLink}>
            Esqueci minha senha
          </Link>
        </div>
        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? "Entrando…" : "Entrar"}
        </Button>
      </form>
      <p className="text-center text-muted-foreground">
        Ainda não tem conta?{" "}
        <Link href="/cadastro" className={classeLink}>
          Criar conta
        </Link>
      </p>
    </CartaoAcesso>
  );
}

export function FormularioCadastro() {
  const router = useRouter();
  const [confirmar, setConfirmar] = useState<string>();
  const { register, control, handleSubmit, formState } = useForm<CadastroForm>({
    resolver: zodResolver(cadastroSchema),
    defaultValues: { nome: "", cnpj: "", responsavel: "", email: "", senha: "", confirmacao: "" },
  });
  const { errors, isSubmitting } = formState;

  async function enviar(d: CadastroForm) {
    try {
      const { confirmarEmail } = await cadastrarEmpresa(d);
      if (confirmarEmail) {
        setConfirmar(d.email);
        return;
      }
      await entrar(d.email, d.senha);
      toast.success("Conta criada");
      router.push("/dashboard");
    } catch (erro) {
      toast.error(mensagemDeErro(erro));
    }
  }

  if (confirmar) {
    return (
      <CartaoAcesso
        titulo="Confirme seu e-mail"
        descricao={`Enviamos um link para ${confirmar}. Abra-o para ativar a conta.`}
      >
        <MailCheck className="mx-auto size-10 text-primary" aria-hidden />
        <Button asChild variant="outline" className="w-full">
          <Link href="/login">Voltar para o login</Link>
        </Button>
      </CartaoAcesso>
    );
  }

  return (
    <CartaoAcesso
      titulo="Criar conta"
      descricao="Cadastre sua empresa para começar. Você será o administrador."
    >
      <form method="post" onSubmit={handleSubmit(enviar)} className="space-y-4" noValidate>
        <Campo rotulo="Nome da empresa" erro={errors.nome?.message}>
          {(a) => <Input {...a} autoComplete="organization" {...register("nome")} />}
        </Campo>
        <Campo rotulo="CNPJ" erro={errors.cnpj?.message}>
          {(a) => (
            <Controller
              control={control}
              name="cnpj"
              render={({ field }) => (
                <Input
                  {...a}
                  {...field}
                  placeholder="00.000.000/0000-00"
                  autoComplete="off"
                  onChange={(e) => field.onChange(formatarCnpj(e.target.value))}
                />
              )}
            />
          )}
        </Campo>
        <Campo rotulo="Nome do responsável" opcional erro={errors.responsavel?.message}>
          {(a) => <Input {...a} autoComplete="name" {...register("responsavel")} />}
        </Campo>
        <Campo rotulo="E-mail" erro={errors.email?.message}>
          {(a) => <Input {...a} type="email" autoComplete="email" {...register("email")} />}
        </Campo>
        <div className="space-y-1.5">
          <p className="font-medium">
            Logotipo <span className="font-normal text-muted-foreground">(opcional)</span>
          </p>
          <Controller
            control={control}
            name="logotipo"
            render={({ field }) => (
              <CampoImagem rotulo="Logotipo" value={field.value} onChange={field.onChange} />
            )}
          />
        </div>
        <CamposNovaSenha
          erroSenha={errors.senha?.message}
          erroConfirmacao={errors.confirmacao?.message}
          senha={register("senha")}
          confirmacao={register("confirmacao")}
        />
        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? "Criando…" : "Criar conta"}
        </Button>
      </form>
      <p className="text-center text-muted-foreground">
        Já tem conta?{" "}
        <Link href="/login" className={classeLink}>
          Entrar
        </Link>
      </p>
    </CartaoAcesso>
  );
}

export function FormularioRecuperarSenha() {
  const [enviadoPara, setEnviadoPara] = useState<string>();
  const { register, handleSubmit, formState } = useForm<RecuperarSenhaForm>({
    resolver: zodResolver(recuperarSenhaSchema),
    defaultValues: { email: "" },
  });

  if (enviadoPara) {
    return (
      <CartaoAcesso
        titulo="Confira seu e-mail"
        descricao={`Se houver uma conta com ${enviadoPara}, você receberá um link para criar uma nova senha.`}
      >
        <MailCheck className="mx-auto size-10 text-primary" aria-hidden />
        <Button asChild variant="outline" className="w-full">
          <Link href="/login">Voltar para o login</Link>
        </Button>
      </CartaoAcesso>
    );
  }

  return (
    <CartaoAcesso titulo="Recuperar senha" descricao="Enviaremos um link para você criar uma nova senha. Funcionários: peçam a nova senha ao administrador.">
      <form
        method="post"
        noValidate
        className="space-y-4"
        onSubmit={handleSubmit(async ({ email }) => {
          try {
            await enviarRecuperacaoSenha(email);
            setEnviadoPara(email);
          } catch (erro) {
            toast.error(mensagemDeErro(erro));
          }
        })}
      >
        <Campo rotulo="E-mail" erro={formState.errors.email?.message}>
          {(a) => <Input {...a} type="email" autoComplete="email" {...register("email")} />}
        </Campo>
        <Button type="submit" className="w-full" disabled={formState.isSubmitting}>
          {formState.isSubmitting ? "Enviando…" : "Enviar link"}
        </Button>
        <Button asChild variant="ghost" className="w-full">
          <Link href="/login">Voltar para o login</Link>
        </Button>
      </form>
    </CartaoAcesso>
  );
}

export function FormularioRedefinirSenha() {
  const router = useRouter();
  const { register, handleSubmit, formState } = useForm<RedefinirSenhaForm>({
    resolver: zodResolver(redefinirSenhaSchema),
    defaultValues: { senha: "", confirmacao: "" },
  });
  const { errors, isSubmitting } = formState;
  return (
    <CartaoAcesso titulo="Nova senha" descricao="Crie uma nova senha para sua conta.">
      <form
        method="post"
        noValidate
        className="space-y-4"
        onSubmit={handleSubmit(async ({ senha }) => {
          try {
            await redefinirSenha(senha);
            toast.success("Senha salva. Entre com ela.");
            router.push("/login");
          } catch (erro) {
            toast.error(mensagemDeErro(erro));
          }
        })}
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
    </CartaoAcesso>
  );
}

export function FormularioPrimeiroAcesso() {
  const router = useRouter();
  const { dados: usuario, erro, tentarNovamente } = useConsulta(obterUsuarioAtual);
  const { register, handleSubmit, formState } = useForm<RedefinirSenhaForm>({
    resolver: zodResolver(redefinirSenhaSchema),
    defaultValues: { senha: "", confirmacao: "" },
  });
  const { errors, isSubmitting } = formState;
  const [mantendo, setMantendo] = useState(false);

  // Quem já concluiu (ou acabou de concluir) segue para o sistema.
  const destino =
    usuario === null ? "/login" : usuario && !usuario.senha_provisoria ? paginaInicial(usuario.perfil) : null;
  useEffect(() => {
    if (destino) router.replace(destino);
  }, [destino, router]);

  if (erro) return <EstadoErro tentarNovamente={tentarNovamente} />;
  if (!usuario || destino) return <Carregando />;

  async function manter() {
    setMantendo(true);
    try {
      await concluirPrimeiroAcesso();
    } catch (erro) {
      toast.error(mensagemDeErro(erro));
      setMantendo(false);
    }
  }

  return (
    <CartaoAcesso
      titulo="Primeiro acesso"
      descricao="Sua senha foi definida pelo administrador. Se quiser, crie uma só sua."
    >
      <form
        method="post"
        noValidate
        className="space-y-4"
        onSubmit={handleSubmit(async (d) => {
          try {
            await trocarSenhaInicial(d);
            toast.success("Senha alterada");
          } catch (erro) {
            toast.error(mensagemDeErro(erro));
          }
        })}
      >
        <CamposNovaSenha
          erroSenha={errors.senha?.message}
          erroConfirmacao={errors.confirmacao?.message}
          senha={register("senha")}
          confirmacao={register("confirmacao")}
        />
        <Button type="submit" className="w-full" disabled={isSubmitting || mantendo}>
          {isSubmitting ? "Salvando…" : "Salvar nova senha"}
        </Button>
        <Button
          type="button"
          variant="ghost"
          className="w-full"
          disabled={isSubmitting || mantendo}
          onClick={manter}
        >
          Manter a senha atual
        </Button>
      </form>
    </CartaoAcesso>
  );
}

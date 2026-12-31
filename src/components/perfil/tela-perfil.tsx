"use client";

import { useState } from "react";

import { CampoImagem } from "@/components/comum/campos";
import { Confirmacao } from "@/components/comum/confirmacao";
import { salvarComAviso } from "@/components/comum/dialogo-formulario";
import { CabecalhoPagina, Carregando, EstadoErro } from "@/components/comum/pagina";
import { useSessao } from "@/components/layout/sessao";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useConsulta } from "@/hooks/use-consulta";
import { alterarLogotipo, obterEmpresa, restaurarDadosDeTeste } from "@/lib/dados";
import { formatarCnpj, rotuloPerfil } from "@/lib/formatos";

export function TelaPerfil() {
  const { administrador, usuario } = useSessao();
  const { dados, erro, tentarNovamente } = useConsulta(obterEmpresa);
  const [salvando, setSalvando] = useState(false);
  const [restaurando, setRestaurando] = useState(false);

  async function trocarLogotipo(logotipo?: string) {
    setSalvando(true);
    await salvarComAviso(
      () => alterarLogotipo(logotipo),
      "Logotipo atualizado",
      () => {},
    );
    setSalvando(false);
  }

  if (erro) return <EstadoErro tentarNovamente={tentarNovamente} />;
  if (!dados) return <Carregando />;
  const pessoais = [
    ["Nome", usuario.nome],
    ["E-mail", usuario.email],
    ["Perfil", rotuloPerfil(usuario.perfil)],
    ["Empresa", dados.nome],
  ];
  const campos = [
    ["Nome da empresa", dados.nome],
    ["CNPJ", formatarCnpj(dados.cnpj)],
    ["Responsável", dados.responsavel ?? "Não informado"],
    ["E-mail", dados.email],
  ];
  return (
    <div className="max-w-2xl">
      <CabecalhoPagina
        titulo="Perfil"
        descricao={administrador ? "Seus dados e os da empresa." : "Seus dados de acesso."}
      />
      <div className="space-y-5">
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Seus dados</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Dados campos={pessoais} />
          </CardContent>
        </Card>
        {administrador && (
          <>
            <Card>
              <CardHeader>
                <CardTitle>
                  <h2>Logotipo da empresa</h2>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <CampoImagem
                  rotulo="Logotipo"
                  value={dados.logotipo}
                  onChange={trocarLogotipo}
                  disabled={salvando}
                />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>
                  <h2>Dados da empresa</h2>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Dados campos={campos} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>
                  <h2>Dados de teste</h2>
                </CardTitle>
                <CardDescription>
                  Nesta versão, tudo fica salvo apenas neste navegador. Você pode voltar aos dados iniciais
                  quando quiser.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button variant="outline" onClick={() => setRestaurando(true)}>
                  Restaurar dados de teste
                </Button>
              </CardContent>
            </Card>
          </>
        )}
      </div>
      <Confirmacao
        aberto={restaurando}
        aoFechar={() => setRestaurando(false)}
        titulo="Restaurar os dados de teste?"
        descricao="Tudo o que você cadastrou neste navegador será substituído pelos dados iniciais."
        acao="Restaurar"
        sucesso="Dados restaurados"
        aoConfirmar={restaurarDadosDeTeste}
      />
    </div>
  );
}

function Dados({ campos }: { campos: string[][] }) {
  return (
    <dl className="grid gap-4 sm:grid-cols-2">
      {campos.map(([rotulo, valor]) => (
        <div key={rotulo} className="min-w-0">
          <dt className="text-xs text-muted-foreground">{rotulo}</dt>
          <dd className="mt-0.5 font-medium break-words">{valor}</dd>
        </div>
      ))}
    </dl>
  );
}

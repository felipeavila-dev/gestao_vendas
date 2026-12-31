"use client";

import { useState } from "react";

import { CampoImagem } from "@/components/comum/campos";
import { Confirmacao } from "@/components/comum/confirmacao";
import { salvarComAviso } from "@/components/comum/dialogo-formulario";
import { CabecalhoPagina, Carregando, EstadoErro } from "@/components/comum/pagina";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useConsulta } from "@/hooks/use-consulta";
import { alterarLogotipo, obterEmpresa, restaurarDadosDeTeste } from "@/lib/dados";
import { formatarCnpj } from "@/lib/formatos";

export function TelaPerfil() {
  const { dados, erro, tentarNovamente } = useConsulta(obterEmpresa);
  const [salvando, setSalvando] = useState(false);
  const [restaurando, setRestaurando] = useState(false);

  async function trocarLogotipo(logotipo?: string) {
    setSalvando(true);
    await salvarComAviso(() => alterarLogotipo(logotipo), "Logotipo atualizado", () => {});
    setSalvando(false);
  }

  if (erro) return <EstadoErro tentarNovamente={tentarNovamente} />;
  if (!dados) return <Carregando />;
  const campos = [
    ["Nome da empresa", dados.nome],
    ["CNPJ", formatarCnpj(dados.cnpj)],
    ["Responsável", dados.responsavel ?? "Não informado"],
    ["E-mail", dados.email],
  ];
  return (
    <div className="max-w-2xl">
      <CabecalhoPagina titulo="Perfil" descricao="Dados cadastrais da sua empresa." />
      <div className="space-y-5">
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Logotipo</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <CampoImagem rotulo="Logotipo" value={dados.logotipo} onChange={trocarLogotipo} disabled={salvando} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Dados cadastrais</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-4 sm:grid-cols-2">
              {campos.map(([rotulo, valor]) => (
                <div key={rotulo} className="min-w-0">
                  <dt className="text-xs text-muted-foreground">{rotulo}</dt>
                  <dd className="mt-0.5 font-medium break-words">{valor}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Dados de teste</h2>
            </CardTitle>
            <CardDescription>
              Nesta versão, tudo fica salvo apenas neste navegador. Você pode voltar aos dados iniciais quando quiser.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" onClick={() => setRestaurando(true)}>
              Restaurar dados de teste
            </Button>
          </CardContent>
        </Card>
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

"use client";

import { Plus, ShoppingCart } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { CampoBusca } from "@/components/comum/campos";
import { CabecalhoPagina, Carregando, EstadoErro, EstadoVazio } from "@/components/comum/pagina";
import { useSessao } from "@/components/layout/sessao";
import { Button } from "@/components/ui/button";
import { useConsulta } from "@/hooks/use-consulta";
import { calcularVenda } from "@/lib/calculos/venda";
import { listarVendas } from "@/lib/dados";
import { normalizar } from "@/lib/formatos";
import { ListaVendas } from "./lista-vendas";

export function TelaVendas() {
  const { administrador } = useSessao();
  const { dados, erro, tentarNovamente } = useConsulta(listarVendas);
  const [busca, setBusca] = useState("");
  const linhas = dados
    ?.filter((v) =>
      normalizar(
        [v.numero, v.cliente ?? "", administrador ? v.vendedorNome : "", ...v.itens.map((i) => i.nome)].join(
          " ",
        ),
      ).includes(normalizar(busca)),
    )
    .map((venda) => ({ venda, valores: calcularVenda(venda) }));

  return (
    <>
      <CabecalhoPagina
        titulo="Vendas"
        descricao={administrador ? "Todas as vendas registradas." : "As vendas que você registrou."}
      >
        <Button asChild>
          <Link href="/vendas/nova">
            <Plus /> Nova venda
          </Link>
        </Button>
      </CabecalhoPagina>
      {erro ? (
        <EstadoErro tentarNovamente={tentarNovamente} />
      ) : !linhas ? (
        <Carregando />
      ) : (
        <div className="space-y-4">
          <CampoBusca
            value={busca}
            onChange={setBusca}
            placeholder={
              administrador
                ? "Buscar por produto, cliente ou vendedor"
                : "Buscar por produto, cliente ou número"
            }
          />
          {linhas.length ? (
            <ListaVendas linhas={linhas} />
          ) : (
            <EstadoVazio
              icone={ShoppingCart}
              titulo={busca ? "Nenhuma venda encontrada" : "Nenhuma venda registrada"}
            />
          )}
        </div>
      )}
    </>
  );
}

"use client";

import { Plus, ShoppingCart } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { CampoBusca } from "@/components/comum/campos";
import { CabecalhoPagina, Carregando, EstadoErro, EstadoVazio } from "@/components/comum/pagina";
import { Button } from "@/components/ui/button";
import { useConsulta } from "@/hooks/use-consulta";
import { calcularVenda } from "@/lib/calculos/venda";
import { listarVendas } from "@/lib/dados";
import { normalizar } from "@/lib/formatos";
import { ListaVendas } from "./lista-vendas";

export function TelaVendas() {
  const { dados, erro, tentarNovamente } = useConsulta(listarVendas);
  const [busca, setBusca] = useState("");
  const linhas = dados
    ?.filter((v) =>
      normalizar([v.numero, v.cliente ?? "", ...v.itens.map((i) => i.nome)].join(" ")).includes(normalizar(busca)),
    )
    .map((venda) => ({ venda, valores: calcularVenda(venda) }));

  return (
    <>
      <CabecalhoPagina titulo="Vendas" descricao="Todas as vendas registradas.">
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
          <CampoBusca value={busca} onChange={setBusca} placeholder="Buscar por produto, cliente ou número" />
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

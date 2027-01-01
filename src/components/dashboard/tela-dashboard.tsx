"use client";

import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { ShoppingCart } from "lucide-react";
import Link from "next/link";

import { AvisoCustoPendente, CabecalhoPagina, Carregando, EstadoErro, EstadoVazio } from "@/components/comum/pagina";
import { Indicador, ValorLucro } from "@/components/comum/valores";
import { GraficoPagamentos, GraficoPeriodo } from "@/components/graficos/graficos";
import { Button } from "@/components/ui/button";
import { ListaVendas } from "@/components/vendas/lista-vendas";
import { useConsulta } from "@/hooks/use-consulta";
import { montarRelatorio } from "@/lib/calculos/relatorio";
import { calcularVenda } from "@/lib/calculos/venda";
import { listarCompras, listarDespesas, listarVendas } from "@/lib/dados";
import { mesAtual } from "@/lib/datas";
import { formatarMoeda } from "@/lib/formatos";

const consultar = async () => {
  const [vendas, despesas, compras] = await Promise.all([
    listarVendas(),
    listarDespesas(),
    listarCompras(),
  ]);
  const periodo = mesAtual();
  return {
    mes: format(parseISO(periodo.inicio), "MMMM 'de' yyyy", { locale: ptBR }),
    resumo: montarRelatorio({ vendas, despesas, compras, periodo }),
    ultimas: vendas.slice(0, 5).map((venda) => ({ venda, valores: calcularVenda(venda) })),
  };
};

export function TelaDashboard() {
  const { dados, erro, tentarNovamente } = useConsulta(consultar);
  if (erro) return <EstadoErro tentarNovamente={tentarNovamente} />;
  if (!dados) return <Carregando />;
  const { mes, resumo, ultimas } = dados;
  return (
    <>
      <CabecalhoPagina titulo="Início" descricao={`Resumo de ${mes}`} />
      <div className="grid gap-3 sm:grid-cols-2 md:gap-4 lg:grid-cols-3">
        <Indicador
          rotulo="Total de vendas"
          detalhe={`${resumo.quantidadeVendas} ${resumo.quantidadeVendas === 1 ? "venda" : "vendas"}`}
        >
          {formatarMoeda(resumo.totalVendas)}
        </Indicador>
        <Indicador rotulo="Compras" detalhe="Estoque e itens manuais">
          {formatarMoeda(resumo.totalCompras)}
        </Indicador>
        <Indicador rotulo="Despesas" detalhe={`${resumo.despesas.length} no mês`}>
          {formatarMoeda(resumo.totalDespesas)}
        </Indicador>
        <Indicador
          rotulo={resumo.resultado < 0 ? "Prejuízo do mês" : "Lucro do mês"}
          detalhe="Lucro das vendas menos despesas"
        >
          <ValorLucro centavos={resumo.resultado} />
        </Indicador>
        {resumo.saldo !== null && (
          <Indicador rotulo="Saldo do mês" detalhe="Vendas menos compras, despesas e taxas">
            <ValorLucro centavos={resumo.saldo} />
          </Indicador>
        )}
      </div>
      <div className="mt-4 empty:hidden">
        <AvisoCustoPendente quantidade={resumo.custosPendentes} />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <GraficoPeriodo titulo="Vendas e despesas" serie={resumo.serie} className="lg:col-span-3" />
        <GraficoPagamentos dados={resumo.porForma} className="lg:col-span-2" />
      </div>
      <section className="mt-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Últimas vendas</h2>
          <Button asChild variant="ghost">
            <Link href="/vendas">Ver todas</Link>
          </Button>
        </div>
        {ultimas.length ? (
          <ListaVendas linhas={ultimas} />
        ) : (
          <EstadoVazio icone={ShoppingCart} titulo="Nenhuma venda registrada" />
        )}
      </section>
    </>
  );
}

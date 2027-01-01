"use client";

import { SearchX } from "lucide-react";
import { useState } from "react";

import { Campo, SelectCategoria } from "@/components/comum/campos";
import {
  Aviso,
  AvisoCustoPendente,
  CabecalhoPagina,
  Carregando,
  EstadoErro,
  EstadoVazio,
} from "@/components/comum/pagina";
import { Indicador, ValorLucro } from "@/components/comum/valores";
import { ListaDespesas } from "@/components/despesas/lista-despesas";
import { GraficoPagamentos, GraficoPeriodo } from "@/components/graficos/graficos";
import { useSessao } from "@/components/layout/sessao";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ListaVendas } from "@/components/vendas/lista-vendas";
import { useConsulta } from "@/hooks/use-consulta";
import { montarRelatorio } from "@/lib/calculos/relatorio";
import { listarCategorias, listarCompras, listarDespesas, listarVendas } from "@/lib/dados";
import { cn } from "@/lib/utils";
import { hoje, periodoPredefinido, type Periodo, type TipoPeriodo } from "@/lib/datas";
import { FORMAS_PAGAMENTO, formatarData, formatarMoeda } from "@/lib/formatos";
import type { TipoRelatorio } from "@/lib/pdf/relatorio";
import type { FormaPagamento } from "@/types";
import { BotaoPdf } from "./botao-pdf";
import { ListaCompras } from "./lista-compras";

const TODAS = "todas";

const consultar = async () => {
  const [vendas, despesas, compras, categorias] = await Promise.all([
    listarVendas(),
    listarDespesas(),
    listarCompras(),
    listarCategorias(),
  ]);
  return { vendas, despesas, compras, categorias, dia: hoje() };
};

export function TelaRelatorios() {
  const { dados, erro, tentarNovamente } = useConsulta(consultar);
  const { administrador, usuario } = useSessao();
  const [tipo, setTipo] = useState<TipoRelatorio>(administrador ? "completo" : "vendas");
  const [tipoPeriodo, setTipoPeriodo] = useState<TipoPeriodo>("mes");
  const [personalizado, setPersonalizado] = useState<Periodo>({ inicio: "", fim: "" });
  const [rascunho, setRascunho] = useState<Periodo>(personalizado);
  const [erroPeriodo, setErroPeriodo] = useState<string>();
  const [categoriaId, setCategoriaId] = useState<string>();
  const [forma, setForma] = useState<FormaPagamento>();

  const periodo =
    tipoPeriodo === "personalizado" || !dados ? personalizado : periodoPredefinido(tipoPeriodo, dados.dia);

  function escolherPeriodo(novo: TipoPeriodo) {
    setTipoPeriodo(novo);
    setErroPeriodo(undefined);
    if (novo === "personalizado") {
      // Mantém o período atual na tela até clicar em FILTRAR.
      setPersonalizado(periodo);
      setRascunho(periodo);
    }
  }

  function filtrar(e: React.FormEvent) {
    e.preventDefault();
    if (!rascunho.inicio || !rascunho.fim) return setErroPeriodo("Informe as duas datas");
    if (rascunho.inicio > rascunho.fim) {
      return setErroPeriodo("A data inicial deve ser anterior à data final");
    }
    setErroPeriodo(undefined);
    setPersonalizado(rascunho);
  }

  const mostraVendas = tipo !== "despesas";
  const mostraDespesas = tipo !== "vendas";
  const r =
    dados &&
    montarRelatorio({
      ...dados,
      periodo,
      // Os filtros de venda ficam ocultos no relatório de despesas.
      categoriaId: mostraVendas ? categoriaId : undefined,
      formaPagamento: mostraVendas ? forma : undefined,
    });

  return (
    <>
      <CabecalhoPagina
        titulo="Relatórios"
        descricao={
          administrador ? "Acompanhe os resultados por período." : "Acompanhe as suas vendas por período."
        }
      />
      <Card className="mb-5">
        <CardContent className="space-y-4">
          {administrador && (
            <Tabs value={tipo} onValueChange={(v) => setTipo(v as TipoRelatorio)}>
              <TabsList className="w-full sm:w-fit" aria-label="Tipo de relatório">
                <TabsTrigger value="completo" className="sm:px-5">
                  Completo
                </TabsTrigger>
                <TabsTrigger value="vendas" className="sm:px-5">
                  Vendas
                </TabsTrigger>
                <TabsTrigger value="despesas" className="sm:px-5">
                  Despesas
                </TabsTrigger>
              </TabsList>
            </Tabs>
          )}
          <div className="grid gap-4 sm:grid-cols-3">
            <Campo rotulo="Período">
              {(a) => (
                <Select
                  disabled={!dados}
                  value={tipoPeriodo}
                  onValueChange={(v) => escolherPeriodo(v as TipoPeriodo)}
                >
                  <SelectTrigger className="w-full" {...a}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="hoje">Hoje</SelectItem>
                    <SelectItem value="7dias">Últimos 7 dias</SelectItem>
                    <SelectItem value="mes">Mês atual</SelectItem>
                    <SelectItem value="personalizado">Personalizado</SelectItem>
                  </SelectContent>
                </Select>
              )}
            </Campo>
            {mostraVendas && (
              <>
                <Campo rotulo="Categoria">
                  {(a) => (
                    <SelectCategoria
                      {...a}
                      categorias={dados?.categorias ?? []}
                      value={categoriaId}
                      onChange={setCategoriaId}
                      vazio="Todas"
                    />
                  )}
                </Campo>
                <Campo rotulo="Forma de pagamento">
                  {(a) => (
                    <Select
                      value={forma ?? TODAS}
                      onValueChange={(v) => setForma(v === TODAS ? undefined : (v as FormaPagamento))}
                    >
                      <SelectTrigger className="w-full" {...a}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={TODAS}>Todas</SelectItem>
                        {FORMAS_PAGAMENTO.map((f) => (
                          <SelectItem key={f.valor} value={f.valor}>
                            {f.rotulo}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </Campo>
              </>
            )}
          </div>
          {tipoPeriodo === "personalizado" && (
            <form noValidate onSubmit={filtrar} className="space-y-3 sm:max-w-md">
              <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2">
                <Campo rotulo="Data inicial">
                  {(a) => (
                    <Input
                      {...a}
                      type="date"
                      value={rascunho.inicio}
                      onChange={(e) => setRascunho({ ...rascunho, inicio: e.target.value })}
                    />
                  )}
                </Campo>
                <Campo rotulo="Data final">
                  {(a) => (
                    <Input
                      {...a}
                      type="date"
                      value={rascunho.fim}
                      onChange={(e) => setRascunho({ ...rascunho, fim: e.target.value })}
                    />
                  )}
                </Campo>
              </div>
              {erroPeriodo && (
                <p role="alert" className="text-sm text-destructive">
                  {erroPeriodo}
                </p>
              )}
              <Button type="submit" className="w-full">
                FILTRAR
              </Button>
            </form>
          )}
        </CardContent>
      </Card>

      {erro ? (
        <EstadoErro tentarNovamente={tentarNovamente} />
      ) : !r ? (
        <Carregando />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground" aria-live="polite">
              Período: {formatarData(periodo.inicio)}
              {periodo.inicio !== periodo.fim && ` a ${formatarData(periodo.fim)}`}
            </p>
            <BotaoPdf
              tipo={tipo}
              relatorio={r}
              periodo={periodo}
              categoria={dados.categorias.find((c) => c.id === categoriaId)?.nome}
              formaPagamento={forma}
              vendedor={administrador ? undefined : usuario.nome}
              mostrarLucro={administrador}
            />
          </div>
          {tipo === "completo" && r.filtroDeVendaAtivo && (
            <Aviso>
              Os filtros de categoria e pagamento valem só para as vendas. O lucro abaixo é o das vendas
              filtradas, sem descontar as despesas, e o saldo do período não é exibido.
            </Aviso>
          )}
          {administrador && mostraVendas && <AvisoCustoPendente quantidade={r.custosPendentes} />}
          <div
            className={cn(
              "grid grid-cols-1 gap-3 min-[400px]:grid-cols-2",
              tipo === "completo" ? "lg:grid-cols-3" : "lg:grid-cols-4",
            )}
          >
            {mostraVendas && (
              <>
                <Indicador rotulo="Quantidade de vendas">{r.quantidadeVendas}</Indicador>
                <Indicador rotulo="Total de vendas">{formatarMoeda(r.totalVendas)}</Indicador>
              </>
            )}
            {tipo === "completo" && (
              <Indicador rotulo="Total de compras">{formatarMoeda(r.totalCompras)}</Indicador>
            )}
            {mostraDespesas && (
              <Indicador rotulo="Total de despesas">{formatarMoeda(r.totalDespesas)}</Indicador>
            )}
            {tipo === "despesas" && (
              <Indicador rotulo="Quantidade de despesas">{r.despesas.length}</Indicador>
            )}
            {tipo === "vendas" && administrador && (
              <Indicador rotulo={r.lucroVendas < 0 ? "Prejuízo das vendas" : "Lucro das vendas"}>
                <ValorLucro centavos={r.lucroVendas} />
              </Indicador>
            )}
            {tipo === "completo" && (
              <Indicador
                rotulo={
                  (r.resultado < 0 ? "Prejuízo" : "Lucro") +
                  (r.filtroDeVendaAtivo ? " das vendas" : " do período")
                }
              >
                <ValorLucro centavos={r.resultado} />
              </Indicador>
            )}
            {tipo === "completo" && r.saldo !== null && (
              <Indicador rotulo="Saldo do período" detalhe="Vendas menos compras, despesas e taxas">
                <ValorLucro centavos={r.saldo} />
              </Indicador>
            )}
          </div>
          <div className="grid gap-4 lg:grid-cols-5">
            <GraficoPeriodo
              titulo={tipo === "completo" ? "Vendas e despesas" : tipo === "vendas" ? "Vendas" : "Despesas"}
              serie={r.serie}
              series={tipo === "completo" ? ["vendas", "despesas"] : [tipo]}
              className={mostraVendas ? "lg:col-span-3" : "lg:col-span-5"}
            />
            {mostraVendas && <GraficoPagamentos dados={r.porForma} className="lg:col-span-2" />}
          </div>
          {mostraVendas && (
            <section>
              <h2 className="mb-3 text-lg font-semibold">Vendas do período</h2>
              {r.linhas.length ? (
                <ListaVendas linhas={r.linhas} />
              ) : (
                <EstadoVazio icone={SearchX} titulo="Nenhuma venda com estes filtros" />
              )}
            </section>
          )}
          {tipo === "completo" && (
            <section>
              <h2 className="mb-3 text-lg font-semibold">Compras do período</h2>
              {r.compras.length ? (
                <ListaCompras compras={r.compras} />
              ) : (
                <EstadoVazio icone={SearchX} titulo="Nenhuma compra neste período" />
              )}
            </section>
          )}
          {mostraDespesas && (
            <section>
              <h2 className="mb-3 text-lg font-semibold">Despesas do período</h2>
              {r.despesas.length ? (
                <ListaDespesas despesas={r.despesas} />
              ) : (
                <EstadoVazio icone={SearchX} titulo="Nenhuma despesa neste período" />
              )}
            </section>
          )}
        </div>
      )}
    </>
  );
}

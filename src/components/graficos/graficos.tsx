"use client";

import { useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { PontoSerie, Relatorio } from "@/lib/calculos/relatorio";
import { formatarMoeda, formatarMoedaCompacta, rotuloPagamento } from "@/lib/formatos";
import { cn } from "@/lib/utils";

const SERIES = {
  vendas: { nome: "Vendas", cor: "var(--chart-1)" },
  despesas: { nome: "Despesas", cor: "var(--chart-2)" },
} as const;
type ChaveSerie = keyof typeof SERIES;

function CartaoGrafico({
  titulo,
  colunas,
  linhas,
  vazio,
  className,
  children,
}: {
  titulo: string;
  colunas: string[];
  linhas: { rotulo: string; valores: number[] }[];
  vazio: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const [tabela, setTabela] = useState(false);
  return (
    <Card className={className}>
      <CardHeader className="flex items-center justify-between">
        <CardTitle>
          <h2>{titulo}</h2>
        </CardTitle>
        {!vazio && (
          <Button variant="ghost" size="sm" aria-pressed={tabela} onClick={() => setTabela(!tabela)}>
            {tabela ? "Ver gráfico" : "Ver tabela"}
          </Button>
        )}
      </CardHeader>
      <CardContent className="flex-1">
        {vazio ? (
          <p className="py-14 text-center text-muted-foreground">Sem valores neste período.</p>
        ) : tabela ? (
          <table className="w-full text-sm">
            <thead className="text-muted-foreground">
              <tr className="border-b">
                {colunas.map((c, i) => (
                  <th key={c} className={cn("py-2 font-medium", i ? "text-right" : "text-left")}>
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {linhas.map((l) => (
                <tr key={l.rotulo} className="border-b last:border-0">
                  <td className="py-2">{l.rotulo}</td>
                  {l.valores.map((v, i) => (
                    <td key={i} className="py-2 text-right tabular-nums">
                      {formatarMoeda(v)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          children
        )}
      </CardContent>
    </Card>
  );
}

function Dica({
  active,
  payload,
  label,
}: {
  active?: boolean;
  label?: string | number;
  payload?: readonly { dataKey?: unknown; value?: unknown }[];
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md">
      <p className="mb-1 text-muted-foreground">{label}</p>
      {payload.map((p) => {
        const serie = SERIES[p.dataKey as ChaveSerie];
        return (
          <p key={serie.nome} className="flex items-center gap-2">
            <span className="size-2 rounded-xs" style={{ background: serie.cor }} />
            {serie.nome}
            <span className="ml-auto pl-3 font-medium tabular-nums">{formatarMoeda(Number(p.value))}</span>
          </p>
        );
      })}
    </div>
  );
}

export function GraficoPeriodo({
  titulo,
  serie,
  series = ["vendas", "despesas"],
  className,
}: {
  titulo: string;
  serie: PontoSerie[];
  series?: ChaveSerie[];
  className?: string;
}) {
  const eixo = { fill: "var(--muted-foreground)", fontSize: 12 };
  return (
    <CartaoGrafico
      titulo={titulo}
      className={className}
      vazio={serie.every((p) => series.every((s) => p[s] === 0))}
      colunas={["Período", ...series.map((s) => SERIES[s].nome)]}
      linhas={serie.map((p) => ({ rotulo: p.rotulo, valores: series.map((s) => p[s]) }))}
    >
      {series.length > 1 && (
        <ul className="mb-3 flex gap-4 text-xs text-muted-foreground">
          {series.map((s) => (
            <li key={s} className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-xs" style={{ background: SERIES[s].cor }} />
              {SERIES[s].nome}
            </li>
          ))}
        </ul>
      )}
      <div className="h-60">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={serie} barGap={2} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--grade)" />
            <XAxis dataKey="rotulo" tickLine={false} axisLine={{ stroke: "var(--grade)" }} tick={eixo} />
            <YAxis
              width={52}
              tickLine={false}
              axisLine={false}
              tick={eixo}
              tickFormatter={(v: number) => formatarMoedaCompacta(v)}
            />
            <Tooltip content={Dica} cursor={{ fill: "var(--muted)", opacity: 0.6 }} />
            {series.map((s) => (
              <Bar
                key={s}
                dataKey={s}
                fill={SERIES[s].cor}
                maxBarSize={24}
                radius={[4, 4, 0, 0]}
                isAnimationActive={false}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </CartaoGrafico>
  );
}

export function GraficoPagamentos({
  dados,
  className,
}: {
  dados: Relatorio["porForma"];
  className?: string;
}) {
  const total = dados.reduce((t, d) => t + d.total, 0);
  const maior = Math.max(1, ...dados.map((d) => d.total));
  return (
    <CartaoGrafico
      titulo="Vendas por forma de pagamento"
      className={className}
      vazio={total === 0}
      colunas={["Forma", "Total"]}
      linhas={dados.map((d) => ({ rotulo: rotuloPagamento(d.forma), valores: [d.total] }))}
    >
      <ul className="space-y-4">
        {dados.map((d) => (
          <li key={d.forma} title={`${((d.total / total) * 100).toFixed(0)}% das vendas`}>
            <div className="mb-1.5 flex justify-between text-sm">
              <span>{rotuloPagamento(d.forma)}</span>
              <span className="font-medium tabular-nums">{formatarMoeda(d.total)}</span>
            </div>
            <div
              className="h-2.5 rounded-r-sm bg-chart-1"
              style={{ width: `${Math.max(0.5, (d.total / maior) * 100)}%` }}
            />
          </li>
        ))}
      </ul>
    </CartaoGrafico>
  );
}

import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from "recharts";
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { formatCurrency } from "@/lib/format";
import type { PurchaseSimulation } from "@/features/installments/lib/purchase";
import { formatAxisCurrency, formatMonth } from "@/features/installments/lib/chart-format";

const chartConfig = {
  remaining: { label: "Fica aplicado", color: "var(--chart-1)" },
} satisfies ChartConfig;

/** O que fica aplicado hoje e depois de cada parcela; a última barra, destacada, é a sobra. */
export function RemainingChart({ simulation }: { simulation: PurchaseSimulation }) {
  const data = [
    { label: "Hoje", remaining: simulation.total },
    ...simulation.withdrawals.map((withdrawal) => ({
      label: formatMonth(withdrawal.installment.dueDate),
      remaining: withdrawal.remaining,
    })),
  ];

  return (
    <ChartContainer config={chartConfig} className="aspect-auto h-60 w-full">
      <BarChart data={data} margin={{ left: 4, right: 4, top: 8 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={4} />
        <YAxis
          tickLine={false}
          axisLine={false}
          width={64}
          tickFormatter={(value: number) => formatAxisCurrency(value)}
        />
        <ChartTooltip
          cursor={{ fill: "var(--muted)" }}
          content={
            <ChartTooltipContent
              hideIndicator
              formatter={(value) => (
                <span className="flex w-full items-center justify-between gap-4">
                  <span>Fica aplicado</span>
                  <span className="tabular-nums">{formatCurrency(Number(value))}</span>
                </span>
              )}
            />
          }
        />
        <Bar dataKey="remaining" radius={[3, 3, 0, 0]} isAnimationActive={false}>
          {data.map((_, index) => (
            <Cell
              key={index}
              fill={index === data.length - 1 ? "var(--primary)" : "var(--color-remaining)"}
              fillOpacity={index === data.length - 1 ? 1 : 0.55}
            />
          ))}
        </Bar>
      </BarChart>
    </ChartContainer>
  );
}

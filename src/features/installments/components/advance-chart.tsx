import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  type ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { toDate } from "@/lib/business-days";
import { formatCurrency, formatDate } from "@/lib/format";
import type { AdvancePlan } from "@/features/installments/lib/early-payment";
import { formatAxisCurrency, formatMonth } from "@/features/installments/lib/chart-format";

const chartConfig = {
  discount: { label: "Desconto do banco", color: "var(--primary)" },
  earnings: { label: "Rendimento aplicado", color: "var(--chart-2)" },
} satisfies ChartConfig;

type SeriesKey = keyof typeof chartConfig;

function isSeriesKey(value: string): value is SeriesKey {
  return value in chartConfig;
}

/** O desconto do banco ao lado do rendimento de deixar aplicado, parcela a parcela. */
export function AdvanceChart({ plan }: { plan: AdvancePlan }) {
  const data = plan.installments.map((row) => ({
    label: formatMonth(row.installment.dueDate),
    day: row.installment.dueDate,
    discount: row.discount,
    earnings: row.earnings,
  }));

  return (
    <ChartContainer config={chartConfig} className="aspect-auto h-64 w-full">
      <BarChart data={data} margin={{ left: 4, right: 4, top: 8 }} barGap={3}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={4} />
        <YAxis
          tickLine={false}
          axisLine={false}
          width={56}
          tickFormatter={(value: number) => formatAxisCurrency(value)}
        />
        <ChartLegend verticalAlign="top" content={<ChartLegendContent />} />
        <ChartTooltip
          cursor={{ fill: "var(--muted)" }}
          content={
            <ChartTooltipContent
              labelFormatter={(_, payload) => {
                const day: unknown = payload[0]?.payload?.day;
                return typeof day === "number" ? formatDate(toDate(day)) : null;
              }}
              formatter={(value, name) => {
                const key = String(name);
                return (
                  <span className="flex w-full items-center justify-between gap-4">
                    <span className="flex items-center gap-2">
                      <span
                        className="size-2.5 rounded-[2px]"
                        style={{ backgroundColor: `var(--color-${key})` }}
                      />
                      {isSeriesKey(key) ? chartConfig[key].label : key}
                    </span>
                    <span className="tabular-nums">{formatCurrency(Number(value))}</span>
                  </span>
                );
              }}
            />
          }
        />
        <Bar dataKey="discount" fill="var(--color-discount)" radius={[3, 3, 0, 0]} isAnimationActive={false} />
        <Bar dataKey="earnings" fill="var(--color-earnings)" radius={[3, 3, 0, 0]} isAnimationActive={false} />
      </BarChart>
    </ChartContainer>
  );
}

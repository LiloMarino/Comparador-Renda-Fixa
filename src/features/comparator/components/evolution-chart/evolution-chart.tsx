import { useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  XAxis,
  YAxis,
} from "recharts";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  type ChartConfig,
} from "@/components/ui/chart";
import { useEffectiveAssets } from "@/features/comparator/hooks/use-effective-assets";
import { useCdi } from "@/hooks/use-settings-store";
import { formatAxisCurrency, formatTickDate } from "./chart-config";
import { ChartLegend } from "./chart-legend";
import { CustomTooltip } from "./chart-tooltip";
import { MetricToggle } from "./metric-toggle";
import { toChartData, type ChartMode, type Metric } from "./transform";
import { ValueModeToggle } from "./value-mode-toggle";

export function EvolutionChart() {
  const assets = useEffectiveAssets();
  const cdi = useCdi();
  const [mode, setMode] = useState<ChartMode>("net");
  const [metric, setMetric] = useState<Metric>("amount");
  const [hidden, setHidden] = useState<Set<string>>(() => new Set());

  const data = toChartData({ assets, cdi, mode, metric });

  const config: ChartConfig = {};
  for (const s of data.series) {
    config[s.id] = { label: s.name, color: s.colorVar };
  }

  if (assets.length === 0) return null;

  function toggleSeries(id: string) {
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{metric === "amount" ? "Evolução do montante" : "Evolução do rendimento"}</CardTitle>
        <CardDescription>
          Cada linha começa na aplicação e termina no resgate, marcado com um ponto. Depois dele,
          fica parada no valor resgatado.
        </CardDescription>
        <CardAction className="flex flex-wrap items-center gap-2">
          <MetricToggle value={metric} onChange={setMetric} />
          <ValueModeToggle value={mode} onChange={setMode} />
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <ChartLegend series={data.series} hidden={hidden} onToggle={toggleSeries} />
        <ChartContainer config={config} className="aspect-auto h-[380px] w-full">
          <LineChart data={data.points} margin={{ left: 4, right: 12, top: 8 }}>
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="date"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              tickFormatter={formatTickDate}
              minTickGap={32}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              tickMargin={4}
              tickFormatter={formatAxisCurrency}
              width={72}
              domain={["auto", "auto"]}
            />
            <ChartTooltip cursor content={<CustomTooltip />} />
            {data.series.map((s) => (
              <Line
                key={s.id}
                type="linear"
                dataKey={s.id}
                name={s.name}
                stroke={`var(--color-${s.id})`}
                strokeWidth={2}
                hide={hidden.has(s.id)}
                isAnimationActive={false}
                dot={(props: { cx?: number; cy?: number; payload?: { date?: string }; index?: number }) =>
                  props.payload?.date === s.redemption && props.cx !== undefined && props.cy !== undefined ? (
                    <circle
                      key={`${s.id}-${props.index}`}
                      cx={props.cx}
                      cy={props.cy}
                      r={4}
                      fill={`var(--color-${s.id})`}
                      stroke="var(--card)"
                      strokeWidth={2}
                    />
                  ) : (
                    <g key={`${s.id}-${props.index}`} />
                  )
                }
              />
            ))}
          </LineChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}

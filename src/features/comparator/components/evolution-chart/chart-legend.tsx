import { cn } from "@/lib/utils";
import { formatChartCurrency } from "./chart-config";
import type { ChartSeries } from "./transform";

type ChartLegendProps = {
  series: ChartSeries[];
  hidden: Set<string>;
  onToggle: (id: string) => void;
};

/** A legenda em cima do gráfico, com o valor no resgate. Clicar mostra ou esconde a linha. */
export function ChartLegend({ series, hidden, onToggle }: ChartLegendProps) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Mostrar ou esconder ativos">
      {series.map((s) => {
        const visible = !hidden.has(s.id);
        return (
          <button
            key={s.id}
            type="button"
            aria-pressed={visible}
            onClick={() => onToggle(s.id)}
            className={cn(
              "flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-left text-sm transition-colors hover:bg-muted",
              !visible && "opacity-45",
            )}
          >
            <span
              aria-hidden
              className="size-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: s.colorVar }}
            />
            <span className="max-w-40 truncate">{s.name}</span>
            <span className="font-medium tabular-nums">{formatChartCurrency(s.final)}</span>
          </button>
        );
      })}
    </div>
  );
}

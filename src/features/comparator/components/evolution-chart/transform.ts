import { addDays, differenceInCalendarDays, formatISO, startOfDay } from "date-fns";
import type { AssetWithId } from "@/features/comparator/schemas/asset-schema";
import { computeAssetValueAt } from "@/features/comparator/lib/calculations";
import { pickColor } from "./chart-config";

export type ChartMode = "gross" | "net";
export type Metric = "amount" | "yield";

/** O valor de cada ativo no dia, ou nulo antes da aplicação dele. */
export type ChartPoint = { date: string } & Record<string, number | string | null>;

export type ChartSeries = {
  id: string;
  name: string;
  colorVar: string;
  /** O valor no resgate, no modo e na métrica do gráfico. */
  final: number;
  /** O dia do resgate, para marcar o ponto na linha. */
  redemption: string;
};

export type ChartData = {
  points: ChartPoint[];
  series: ChartSeries[];
};

type TransformInput = {
  assets: AssetWithId[];
  cdi: number;
  mode: ChartMode;
  metric: Metric;
};

// Pontos o bastante para os degraus do IR aparecerem, sem pesar em prazos longos
const MAX_POINTS = 400;

function iso(date: Date): string {
  return formatISO(date, { representation: "date" });
}

/**
 * Do primeiro dia de aplicação ao último resgate entre os ativos. Cada linha começa na
 * aplicação do ativo e, depois do resgate, fica parada no valor resgatado, para dar para
 * comparar ativos com prazos diferentes no mesmo gráfico.
 */
export function toChartData({ assets, cdi, mode, metric }: TransformInput): ChartData {
  if (assets.length === 0) return { points: [], series: [] };

  const valueAt = (asset: AssetWithId, date: Date) => {
    const raw = computeAssetValueAt(asset, cdi, date, mode);
    return metric === "yield" ? raw - asset.amountCents / 100 : raw;
  };

  const series = assets.map((asset, index) => ({
    id: asset.id,
    name: asset.name,
    colorVar: pickColor(index),
    final: valueAt(asset, asset.redemptionDate),
    redemption: iso(asset.redemptionDate),
  }));

  const start = startOfDay(new Date(Math.min(...assets.map((a) => a.applicationDate.getTime()))));
  const end = startOfDay(new Date(Math.max(...assets.map((a) => a.redemptionDate.getTime()))));
  const span = Math.max(0, differenceInCalendarDays(end, start));
  const step = Math.max(1, Math.ceil(span / MAX_POINTS));

  // A amostragem regular, mais as datas de aplicação e resgate de cada ativo
  const days = new Set<number>();
  for (let offset = 0; offset <= span; offset += step) days.add(offset);
  days.add(span);
  for (const asset of assets) {
    days.add(differenceInCalendarDays(asset.applicationDate, start));
    days.add(differenceInCalendarDays(asset.redemptionDate, start));
  }

  const points = [...days]
    .sort((a, b) => a - b)
    .map((offset) => {
      const date = addDays(start, offset);
      const point: ChartPoint = { date: iso(date) };
      for (const asset of assets) {
        point[asset.id] =
          differenceInCalendarDays(date, asset.applicationDate) < 0 ? null : valueAt(asset, date);
      }
      return point;
    });

  return { points, series };
}

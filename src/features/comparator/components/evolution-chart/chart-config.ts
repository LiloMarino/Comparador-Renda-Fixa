import { format, parseISO } from "date-fns";
import { formatCurrency } from "@/lib/format";

export const CHART_COLOR_VARS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
] as const;

export function pickColor(index: number): string {
  return CHART_COLOR_VARS[index % CHART_COLOR_VARS.length];
}

export function formatTickDate(iso: string): string {
  return format(parseISO(iso), "MM/yy");
}

export function formatTooltipDate(iso: string): string {
  return format(parseISO(iso), "dd/MM/yyyy");
}

export function formatChartCurrency(value: number): string {
  return formatCurrency(value);
}

const compactCurrency = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  notation: "compact",
  maximumFractionDigits: 1,
});

/** "R$ 10,5 mil" no eixo, para sobrar largura para as linhas. */
export function formatAxisCurrency(value: number): string {
  return compactCurrency.format(value);
}

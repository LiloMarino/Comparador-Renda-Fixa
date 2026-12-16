import { toDate, type Day } from "@/lib/business-days";

const compactCurrency = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  notation: "compact",
  maximumFractionDigits: 1,
});

/** "R$ 1,2 mil" no eixo, para não comer a largura do gráfico. */
export function formatAxisCurrency(value: number): string {
  return compactCurrency.format(value);
}

const monthYear = new Intl.DateTimeFormat("pt-BR", {
  month: "short",
  year: "2-digit",
});

/** "mar. 27" vira "mar/27". */
export function formatMonth(day: Day): string {
  return monthYear.format(toDate(day)).replace(". de ", "/").replace(" de ", "/");
}

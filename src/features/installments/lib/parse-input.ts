import { addMonths, dayFromIso, today, toIso, type Day } from "@/lib/business-days";
import type { InvestmentTerms } from "@/lib/fixed-income";
import { formatCurrency, formatPercentNumber } from "@/lib/format";
import { parseLocaleNumber } from "@/lib/parse";
import type {
  DiscountMode,
  InvestmentInput,
} from "@/features/installments/hooks/use-installments-store";

export const MAX_INSTALLMENTS = 60;

/** Valor maior que zero, ou nulo enquanto o campo não fecha. */
export function parsePositive(text: string): number | null {
  const value = parseLocaleNumber(text);
  return value > 0 ? value : null;
}

export function parseCount(text: string): number | null {
  const count = Number(text);
  return Number.isInteger(count) && count >= 1 && count <= MAX_INSTALLMENTS ? count : null;
}

/** O mesmo dia do mês seguinte: o vencimento mais comum da primeira parcela. */
export function nextMonthIso(): string {
  return toIso(addMonths(today(), 1));
}

/** Campo de data vazio vale o mês seguinte. */
export function parseDue(text: string): Day | null {
  return dayFromIso(text || nextMonthIso());
}

export function parseInvestment(input: InvestmentInput): InvestmentTerms | null {
  const rate = parsePositive(input.rate);
  return rate === null
    ? null
    : { investmentType: input.investmentType, yieldType: input.yieldType, rate };
}

/**
 * O desconto à vista em %, informado em % ou pelo preço à vista em R$. `value` nulo é
 * campo vazio; `error` diz por que o valor não fecha.
 */
export function parseCashDiscount(
  text: string,
  mode: DiscountMode | undefined,
  fullPrice: number | null,
): { value: number | null; error: string | null } {
  if (!text.trim()) return { value: null, error: null };
  const number = parseLocaleNumber(text);
  if (mode === "price") {
    if (fullPrice === null) return { value: null, error: null };
    if (number <= 0 || number >= fullPrice) {
      return { value: null, error: "Precisa ser menor que o valor parcelado." };
    }
    return { value: (1 - number / fullPrice) * 100, error: null };
  }
  if (number <= 0 || number >= 100) return { value: null, error: "Entre 0 e 100%." };
  return { value: number, error: null };
}

/** O outro lado da conta embaixo do campo: o % quando se digitou o preço, e vice-versa. */
export function discountNote(
  mode: DiscountMode | undefined,
  discount: number | null,
  fullPrice: number | null,
): string | null {
  if (discount === null || fullPrice === null) return null;
  if (mode === "price") return `Desconto de ${formatPercentNumber(discount)}`;
  return `Preço à vista de ${formatCurrency(fullPrice * (1 - discount / 100))}`;
}

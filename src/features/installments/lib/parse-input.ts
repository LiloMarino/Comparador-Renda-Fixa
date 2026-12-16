import { addMonths, dayFromIso, today, toIso, type Day } from "@/lib/business-days";
import type { InvestmentTerms } from "@/lib/fixed-income";
import { parseLocaleNumber } from "@/lib/parse";
import type { InvestmentInput } from "@/features/installments/hooks/use-installments-store";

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

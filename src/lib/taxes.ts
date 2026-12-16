import type { InvestmentType } from "@/lib/enum";

/** Alíquota do IR regressivo, em fração, pelo prazo em dias corridos. */
export function incomeTaxRate(calendarDays: number): number {
  if (calendarDays <= 180) return 0.225;
  if (calendarDays <= 360) return 0.2;
  if (calendarDays <= 720) return 0.175;
  return 0.15;
}

// IOF regressivo sobre o rendimento: no dia N corrido da aplicação, o N-ésimo valor;
// do dia 30 em diante, zero
const IOF_TABLE = [
  96, 93, 90, 86, 83, 80, 76, 73, 70, 66, 63, 60, 56, 53, 50, 46, 43, 40, 36, 33, 30, 26, 23, 20,
  16, 13, 10, 6, 3,
].map((percent) => percent / 100);

/** Alíquota do IOF, em fração do rendimento, pelo prazo em dias corridos. */
export function iofRate(calendarDays: number): number {
  if (calendarDays >= IOF_TABLE.length + 1) return 0;
  return IOF_TABLE[Math.max(calendarDays, 1) - 1];
}

export function isTaxExempt(investmentType: InvestmentType): boolean {
  return investmentType === "LCI" || investmentType === "LCA";
}

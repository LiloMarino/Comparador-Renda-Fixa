import { isBusinessDay, type Day } from "@/lib/business-days";
import type { InvestmentType, YieldType } from "@/lib/enum";
import { incomeTaxRate, iofRate, isTaxExempt } from "@/lib/taxes";

const BUSINESS_DAYS_PER_YEAR = 252;

/** `rate` em %: do CDI no pós-fixado, ao ano no prefixado. */
export type InvestmentTerms = {
  investmentType: InvestmentType;
  yieldType: YieldType;
  rate: number;
};

export type Redemption = { gross: number; iof: number; incomeTax: number; net: number };

/**
 * Uma aplicação só, feita em `start` e resgatada de uma vez ou aos poucos, com o CDI
 * anual constante. O fator acumulado vale 1 no dia da aplicação e cresce a cada dia
 * útil, então cada real resgatado no dia `t` carrega o ganho `1 - 1/F(t)`, com o IOF e o
 * IR da idade da aplicação. Depois de `until`, o título para de render.
 */
export class Application {
  private readonly start: Day;
  private readonly factors: number[];
  private readonly exempt: boolean;

  constructor(terms: InvestmentTerms, start: Day, until: Day, cdiPercentYear: number) {
    this.start = start;
    this.exempt = isTaxExempt(terms.investmentType);
    const daily =
      terms.yieldType === "pre"
        ? Math.pow(1 + terms.rate / 100, 1 / BUSINESS_DAYS_PER_YEAR)
        : 1 +
          (Math.pow(1 + cdiPercentYear / 100, 1 / BUSINESS_DAYS_PER_YEAR) - 1) *
            (terms.rate / 100);
    this.factors = [1];
    let current = 1;
    for (let day = start; day < until; day += 1) {
      if (isBusinessDay(day)) current *= daily;
      this.factors.push(current);
    }
  }

  /** `F(d)`: fora de [start, until], vale o da ponta. */
  factor(day: Day): number {
    const index = Math.min(Math.max(day - this.start, 0), this.factors.length - 1);
    return this.factors[index];
  }

  private rates(day: Day): { iof: number; income: number } {
    const days = day - this.start;
    return { iof: iofRate(days), income: this.exempt ? 0 : incomeTaxRate(days) };
  }

  redeem(gross: number, day: Day): Redemption {
    const gain = gross * (1 - 1 / this.factor(day));
    if (gain <= 0) return { gross, iof: 0, incomeTax: 0, net: gross };
    const { iof, income } = this.rates(day);
    const iofAmount = gain * iof;
    const incomeTax = (gain - iofAmount) * income;
    return { gross, iof: iofAmount, incomeTax, net: gross - iofAmount - incomeTax };
  }

  /** O resgate total, no dia, de `amount` aplicado em `start`. */
  valueAt(amount: number, day: Day): Redemption {
    return this.redeem(amount * this.factor(day), day);
  }

  /** O bruto que, resgatado no dia, deixa `net` depois do IOF e do IR. */
  grossForNet(net: number, day: Day): number {
    const gainShare = 1 - 1 / this.factor(day);
    if (gainShare <= 0) return net;
    const { iof, income } = this.rates(day);
    return net / (1 - gainShare * (iof + income * (1 - iof)));
  }
}

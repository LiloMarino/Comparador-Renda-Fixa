import { addMonths, businessOnOrBefore, type Day } from "@/lib/business-days";
import { Application, type InvestmentTerms, type Redemption } from "@/lib/fixed-income";
import { solve } from "@/lib/solve";

// A curva de empate vai até esse número de parcelas, ou até o informado se for maior
const CURVE_INSTALLMENTS = 24;

export type Installment = { dueDate: Day; amount: number };

/** A parcela paga pelo investimento no último dia útil até o vencimento. `remaining` é o
 * líquido do que fica aplicado logo depois dela, se tudo fosse resgatado no dia. */
export type Withdrawal = {
  installment: Installment;
  withdrawnOn: Day;
  redemption: Redemption;
  remaining: number;
};

export type CurvePoint = { installments: number; breakEvenDiscount: number };

export type BreakEvenRate = { label: string; format: (rate: number) => string; rate: number | null };

export type Purchase = {
  amount: number;
  installments: number;
  start: Day;
  firstDue: Day;
  /** Em %, nulo quando só interessa o desconto de empate. */
  discount: number | null;
};

export type PaymentChoice = "cash" | "installments";

/** `breakEvenDiscount` em fração (0,05 é 5%). `winner` nulo sem desconto informado ou no
 * empate exato. */
export type PurchaseSimulation = {
  total: number;
  cashPrice: number | null;
  withdrawals: Withdrawal[];
  installmentsLeftover: number;
  cashLeftover: number | null;
  winner: PaymentChoice | null;
  difference: number | null;
  breakEvenDiscount: number;
  breakEvenRates: BreakEvenRate[] | null;
  curve: CurvePoint[];
};

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

/** Parcelas mensais no mesmo dia do mês, limitado ao último. O preço se divide em
 * centavos, e o resto vai na primeira parcela. */
export function schedule(price: number, count: number, firstDue: Day): Installment[] {
  const priceCents = Math.round(price * 100);
  const baseCents = Math.floor(priceCents / count);
  return Array.from({ length: count }, (_, index) => ({
    dueDate: addMonths(firstDue, index),
    amount: (index === 0 ? priceCents - baseCents * (count - 1) : baseCents) / 100,
  }));
}

/** O valor inteiro aplicado em `start`, com as parcelas saindo dele. A aplicação conta em
 * unidades do fator acumulado, que valem `F(t)` cada. */
class InstallmentsPath {
  readonly application: Application;
  readonly withdrawals: Withdrawal[] = [];
  readonly end: Day;
  readonly leftover: number;

  constructor(application: Application, installments: Installment[], start: Day) {
    this.application = application;
    let units = sum(installments.map((installment) => installment.amount));
    for (const installment of installments) {
      const day = Math.max(start, businessOnOrBefore(installment.dueDate));
      const gross = application.grossForNet(installment.amount, day);
      units -= gross / application.factor(day);
      this.withdrawals.push({
        installment,
        withdrawnOn: day,
        redemption: application.redeem(gross, day),
        remaining: this.netAt(units, day),
      });
    }
    this.end = this.withdrawals[this.withdrawals.length - 1].withdrawnOn;
    this.leftover = this.netAt(units, this.end);
  }

  private netAt(units: number, day: Day): number {
    const value = units * this.application.factor(day);
    return value > 0 ? this.application.redeem(value, day).net : value;
  }
}

/** O desconto, em fração do total, cujo valor aplicado até o último vencimento vira a
 * mesma sobra do parcelado. */
function breakEvenDiscount(path: InstallmentsPath, total: number): number {
  return path.leftover / (total * path.application.valueAt(1, path.end).net);
}

// Os investimentos hipotéticos da conta "do desconto para o investimento", com a faixa
// de taxa em que a bisseção começa
const BREAK_EVEN_PRODUCTS: Array<{
  label: string;
  terms: Omit<InvestmentTerms, "rate">;
  low: number;
  high: number;
  format: (rate: number) => string;
}> = [
  {
    label: "CDB pelo CDI",
    terms: { investmentType: "CDB", yieldType: "pos" },
    low: 0,
    high: 100,
    format: (rate) => `${formatRate(rate)}% do CDI`,
  },
  {
    label: "LCI ou LCA pelo CDI (isentas de IR)",
    terms: { investmentType: "LCA", yieldType: "pos" },
    low: 0,
    high: 100,
    format: (rate) => `${formatRate(rate)}% do CDI`,
  },
  {
    label: "CDB prefixado",
    terms: { investmentType: "CDB", yieldType: "pre" },
    low: 0,
    high: 10,
    format: (rate) => `${formatRate(rate)}% ao ano`,
  },
];

function formatRate(rate: number): string {
  return rate.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function breakEvenRates(
  purchase: Purchase,
  installments: Installment[],
  discount: number,
  cdi: number,
): BreakEvenRate[] {
  const total = sum(installments.map((installment) => installment.amount));
  const saved = (total * discount) / 100;
  const end = businessOnOrBefore(installments[installments.length - 1].dueDate);
  return BREAK_EVEN_PRODUCTS.map((product) => {
    const gap = (rate: number) => {
      const application = new Application({ ...product.terms, rate }, purchase.start, end, cdi);
      const path = new InstallmentsPath(application, installments, purchase.start);
      return path.leftover - application.valueAt(saved, path.end).net;
    };
    return {
      label: product.label,
      format: product.format,
      rate: solve(gap, product.low, product.high),
    };
  });
}

/**
 * À vista ou parcelado com o dinheiro aplicado: qual caminho termina com mais dinheiro.
 *
 * No parcelado, o valor inteiro fica aplicado desde o início e cada parcela sai do
 * investimento no dia dela, pelo bruto que deixa a parcela líquida de IOF e IR. O que
 * sobra no último vencimento é o ganho de parcelar. À vista, o desconto é o ganho, e ele
 * fica no mesmo investimento até o mesmo último vencimento.
 */
export function simulatePurchase(
  purchase: Purchase,
  terms: InvestmentTerms,
  cdi: number,
): PurchaseSimulation {
  const curveCount = Math.max(CURVE_INSTALLMENTS, purchase.installments);
  const horizon = businessOnOrBefore(addMonths(purchase.firstDue, curveCount - 1));
  const application = new Application(terms, purchase.start, Math.max(horizon, purchase.start), cdi);

  const installments = schedule(purchase.amount, purchase.installments, purchase.firstDue);
  const total = sum(installments.map((installment) => installment.amount));
  const path = new InstallmentsPath(application, installments, purchase.start);

  const saved = purchase.discount !== null ? (total * purchase.discount) / 100 : null;
  const cashLeftover = saved !== null ? application.valueAt(saved, path.end).net : null;
  let winner: PaymentChoice | null = null;
  if (cashLeftover !== null && Math.abs(cashLeftover - path.leftover) >= 0.005) {
    winner = cashLeftover > path.leftover ? "cash" : "installments";
  }

  const curve: CurvePoint[] = [];
  for (let count = 1; count <= curveCount; count += 1) {
    const option = schedule(purchase.amount, count, purchase.firstDue);
    curve.push({
      installments: count,
      breakEvenDiscount: breakEvenDiscount(
        new InstallmentsPath(application, option, purchase.start),
        sum(option.map((installment) => installment.amount)),
      ),
    });
  }

  return {
    total,
    cashPrice: saved !== null ? total - saved : null,
    withdrawals: path.withdrawals,
    installmentsLeftover: path.leftover,
    cashLeftover,
    winner,
    difference: cashLeftover !== null ? Math.abs(cashLeftover - path.leftover) : null,
    breakEvenDiscount: breakEvenDiscount(path, total),
    breakEvenRates:
      purchase.discount !== null
        ? breakEvenRates(purchase, installments, purchase.discount, cdi)
        : null,
    curve,
  };
}
